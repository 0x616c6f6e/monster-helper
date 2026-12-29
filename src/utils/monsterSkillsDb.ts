/**
 * 懒人「百战信息辅助」(LM_Monster) 的数据读取。
 *
 * 数据文件：<SeasunGame>/Game/JX3/bin/zhcn_hd/interface/lm#data/!all-users@zhcn_hd/userdata/monster_skills.db
 * 它是一个普通 SQLite，表 data(key, value) 每行对应一个角色；
 * value 是 LM 的二进制 Lua table（t/s/n/b 标签），包含 spirit / endurance / levels。
 */

export interface MonsterSkillRecord {
    guid: string;
    name: string;
    region: string;
    server: string;
    force: number;
    sex: number;
    spirit: number;
    endurance: number;
    time: number;
    levels: Record<string, number>;
    /** 从 userdata\<账号>\<区服>\<角色名> 反查到的游戏账号目录名（数据库本身不含账号）。 */
    account?: string;
}

export const MONSTER_DB_PATH_SEGMENTS = [
    "Game",
    "JX3",
    "bin",
    "zhcn_hd",
    "interface",
    "lm#data",
    "!all-users@zhcn_hd",
    "userdata",
    "monster_skills.db",
];

type SqlJsStatic = {
    Database: new (data?: Uint8Array) => {
        exec: (sql: string) => { columns: string[]; values: any[][] }[];
        close: () => void;
    };
};

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

const loadSqlJs = () => {
    if (sqlJsPromise) return sqlJsPromise;
    sqlJsPromise = new Promise<SqlJsStatic>((resolve, reject) => {
        const begin = (init: (options: { locateFile: (file: string) => string }) => Promise<SqlJsStatic>) => {
            init({ locateFile: (file) => `${import.meta.env.BASE_URL}vendor/sql.js/${file}` }).then(resolve, reject);
        };
        const existing = (window as any).initSqlJs;
        if (existing) {
            begin(existing);
            return;
        }
        const script = document.createElement("script");
        script.src = `${import.meta.env.BASE_URL}vendor/sql.js/sql-wasm.js`;
        script.onload = () => begin((window as any).initSqlJs);
        script.onerror = () => reject(new Error("sql.js 加载失败（请检查网络或刷新重试）"));
        document.head.appendChild(script);
    }).catch((error) => {
        sqlJsPromise = null;
        throw error;
    });
    return sqlJsPromise;
};

class LuaPackReader {
    private view: DataView;
    private bytes: Uint8Array;
    private pos = 0;
    private text = new TextDecoder("gbk");

    constructor(bytes: Uint8Array) {
        this.bytes = bytes;
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }

    get done() {
        return this.pos >= this.bytes.byteLength;
    }

    private u16() {
        const value = this.view.getUint16(this.pos, true);
        this.pos += 2;
        return value;
    }

    read(): any {
        const tag = String.fromCharCode(this.bytes[this.pos++]);
        if (tag === "t") {
            const count = this.u16();
            const table: Record<string, any> = {};
            for (let i = 0; i < count; i++) {
                const key = this.read();
                table[String(key)] = this.read();
            }
            return table;
        }
        if (tag === "s") {
            const length = this.u16();
            const slice = this.bytes.subarray(this.pos, this.pos + length);
            this.pos += length;
            return this.text.decode(slice);
        }
        if (tag === "n") {
            const value = this.view.getFloat64(this.pos, true);
            this.pos += 8;
            return value;
        }
        if (tag === "b") {
            return this.bytes[this.pos++] !== 0;
        }
        if (tag === "N") {
            return null;
        }
        throw new Error(`无法解析的 Lua 数据标签：${tag}`);
    }
}

const decodeBinaryLuaTable = (bytes: Uint8Array): Record<string, any> => {
    if (!bytes.byteLength) throw new Error("monster_skills.db 里的角色数据为空");
    const reader = new LuaPackReader(bytes);
    const result = reader.read();
    if (!result || typeof result !== "object") throw new Error("monster_skills.db 里的角色数据格式不正确");
    return result;
};

export const parseMonsterSkillsDatabase = async (buffer: ArrayBuffer): Promise<MonsterSkillRecord[]> => {
    const SQL = await loadSqlJs();
    const db = new SQL.Database(new Uint8Array(buffer));
    try {
        const result = db.exec("SELECT key, value FROM data");
        if (!result.length) return [];
        const [columns, rows] = [result[0].columns, result[0].values];
        if (!columns.includes("key") || !columns.includes("value")) {
            throw new Error("monster_skills.db 结构不符合预期（缺少 key/value）");
        }
        const keyIndex = columns.indexOf("key");
        const valueIndex = columns.indexOf("value");
        const records: MonsterSkillRecord[] = [];
        for (const row of rows) {
            const key = String(row[keyIndex]);
            const raw = row[valueIndex];
            if (!(raw instanceof Uint8Array)) {
                throw new Error(`角色 ${key} 的数据不是二进制 BLOB`);
            }
            const table = decodeBinaryLuaTable(raw);
            const levels: Record<string, number> = {};
            for (const [id, level] of Object.entries(table.levels || {})) {
                const n = Number(id);
                const value = Number(level);
                if (Number.isFinite(n) && Number.isFinite(value)) levels[String(Math.trunc(n))] = value;
            }
            records.push({
                guid: String(table.guid ?? key),
                name: String(table.name ?? ""),
                region: String(table.region ?? ""),
                server: String(table.server ?? ""),
                force: Number(table.force) || 0,
                sex: Number(table.sex) || 0,
                spirit: Number(table.spirit) || 0,
                endurance: Number(table.endurance) || 0,
                time: Number(table.time) || 0,
                levels,
            });
        }
        return records;
    } finally {
        db.close();
    }
};

/** 从用户选择的 SeasunGame 目录句柄出发，按固定路径取 monster_skills.db 文件。 */
export const readMonsterSkillsFileFromDirectory = async (root: any): Promise<File> => {
    let current = root;
    for (let i = 0; i < MONSTER_DB_PATH_SEGMENTS.length - 1; i++) {
        try {
            current = await current.getDirectoryHandle(MONSTER_DB_PATH_SEGMENTS[i]);
        } catch {
            throw new Error(
                `没有找到 ${MONSTER_DB_PATH_SEGMENTS.slice(0, i + 1).join("\\")}；请确认选择的是 SeasunGame 这个文件夹`
            );
        }
    }
    const filename = MONSTER_DB_PATH_SEGMENTS[MONSTER_DB_PATH_SEGMENTS.length - 1];
    let handle: any;
    try {
        handle = await current.getFileHandle(filename);
    } catch {
        throw new Error(`没有找到 ${MONSTER_DB_PATH_SEGMENTS.join("\\")}`);
    }
    return handle.getFile();
};

/**
 * 从 <SeasunGame>/Game/JX3/bin/zhcn_hd/userdata 读账号归属：
 * userdata\<账号>\<区服>\<服务器>\<角色名>\...
 * 返回 `${server}\u0000${roleName}` → 账号名数组（同名同服若出现在多账号下则不唯一）。
 */
export const readAccountRoleMapFromSeasunDirectory = async (root: any): Promise<Record<string, string[]>> => {
    let current = root;
    for (const segment of ["Game", "JX3", "bin", "zhcn_hd", "userdata"]) {
        try {
            current = await current.getDirectoryHandle(segment);
        } catch {
            throw new Error(`没有找到 userdata 目录（${segment}）`);
        }
    }
    const result: Record<string, string[]> = {};
    const entriesOf = (dir: any): AsyncIterable<[string, any]> => dir.entries();
    for await (const [accountName, accountHandle] of entriesOf(current)) {
        if (accountHandle.kind !== "directory") continue;
        for await (const [, regionHandle] of entriesOf(accountHandle)) {
            if (regionHandle.kind !== "directory") continue;
            for await (const [, serverHandle] of entriesOf(regionHandle)) {
                if (serverHandle.kind !== "directory") continue;
                for await (const [roleName, roleHandle] of entriesOf(serverHandle)) {
                    if (roleHandle.kind !== "directory") continue;
                    const key = `${serverHandle.name}\u0000${roleName}`;
                    if (!result[key]) result[key] = [];
                    result[key].push(accountName);
                }
            }
        }
    }
    return result;
};

export const formatMonsterSnapshotTime = (epochSeconds: number) => {
    if (!epochSeconds) return "—";
    const date = new Date(epochSeconds * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
