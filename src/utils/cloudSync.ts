import { nextTick, reactive } from "vue";
import type { Pinia } from "pinia";
import { compressToBase64, decompressFromBase64 } from "lz-string";
import { useRoleStore } from "@/store/role";

/**
 * 无名额/无密码的云同步：用户名就是共享键。
 *
 * 数据存放在一个 Telegraph 页面里，整个页面内容是 lz-string 压缩后的 JSON：
 * { version: 1, users: { [username]: { updatedAt, data } } }
 * 其中 data 是角色 store（roles + accountOrder）的压缩 JSON。
 *
 * 这里没有账号密码或 GitHub 令牌，任何知道用户名的人都能读取并修改该用户的云端角色；
 * 仅用于方便的多设备共享，不要存放敏感信息。
 */
const CLOUD_USER_KEY = "mh-cloud-username";
const CLOUD_API = "https://api.telegra.ph";
const CLOUD_ACCOUNT_TOKEN = "0ae512f12bf5ad8340a16daff8e05b50a940f192c8c8a3329163260dc742";
const CLOUD_PAGE_PATH = "Monster-Helper-Role-Sync-12-29";
const CLOUD_PAGE_TITLE = "Monster Helper Role Sync";

interface CloudUserRecord {
    updatedAt: number;
    data: string;
}
interface CloudRoot {
    version: number;
    users: Record<string, CloudUserRecord>;
}
interface RoleSnapshot {
    roles: Role[];
    accountOrder: string[];
}

export const cloudSyncState = reactive({
    username: "",
    initialized: false,
    loading: false,
    saving: false,
    error: "",
    lastSyncedAt: 0,
});

let roleStore: ReturnType<typeof useRoleStore> | null = null;
let applyingRemote = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let lastRemoteStamp = "";
let lastSyncedSnapshot = "";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

const collectText = (nodes: unknown): string => {
    if (!Array.isArray(nodes)) return "";
    return nodes
        .map((node: any) => (typeof node === "string" ? node : collectText(node?.children)))
        .join("");
};

const hashString = (value: string) => {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
};

const recordStamp = (record: CloudUserRecord) => `${record.updatedAt}:${hashString(record.data)}`;

const currentSnapshot = () =>
    JSON.stringify({
        roles: roleStore?.roles ?? [],
        accountOrder: roleStore?.accountOrder ?? [],
    } satisfies RoleSnapshot);

const createUserRecord = (): CloudUserRecord => ({
    updatedAt: Date.now(),
    data: compressToBase64(currentSnapshot()),
});

const fetchCloudRoot = async (): Promise<CloudRoot> => {
    const response = await fetch(
        `${CLOUD_API}/getPage/${encodeURIComponent(CLOUD_PAGE_PATH)}?return_content=true`
    );
    if (!response.ok) throw new Error(`云端读取失败（HTTP ${response.status}）`);
    const payload = await response.json();
    if (!payload?.ok) throw new Error(payload?.error || "云端读取失败");
    const text = collectText(payload.result?.content);
    if (!text) return { version: 1, users: {} };
    const raw = decompressFromBase64(text);
    if (!raw) throw new Error("云端数据无法解析");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.users || typeof parsed.users !== "object") {
        throw new Error("云端数据格式不正确");
    }
    return { version: 1, users: parsed.users as Record<string, CloudUserRecord> };
};

const writeCloudRoot = async (root: CloudRoot) => {
    const text = compressToBase64(JSON.stringify(root));
    const content = JSON.stringify([{ tag: "pre", children: [text] }]);
    const body = new URLSearchParams({
        access_token: CLOUD_ACCOUNT_TOKEN,
        path: CLOUD_PAGE_PATH,
        title: CLOUD_PAGE_TITLE,
        content,
        return_content: "true",
    });
    const response = await fetch(`${CLOUD_API}/editPage`, { method: "POST", body });
    if (!response.ok) throw new Error(`云端保存失败（HTTP ${response.status}）`);
    const payload = await response.json();
    if (!payload?.ok) throw new Error(payload?.error || "云端保存失败");
};

const applyCloudRecord = async (record: CloudUserRecord) => {
    if (!roleStore) return;
    const raw = decompressFromBase64(record.data);
    if (!raw) throw new Error("云端角色数据无法解析");
    const snapshot = JSON.parse(raw) as RoleSnapshot;
    if (!snapshot || !Array.isArray(snapshot.roles)) throw new Error("云端角色数据格式不正确");
    applyingRemote = true;
    roleStore.roles = snapshot.roles;
    roleStore.accountOrder = Array.isArray(snapshot.accountOrder) ? snapshot.accountOrder : [];
    await nextTick();
    applyingRemote = false;
    lastRemoteStamp = recordStamp(record);
    lastSyncedSnapshot = currentSnapshot();
    cloudSyncState.lastSyncedAt = Date.now();
    cloudSyncState.error = "";
};

export const scheduleCloudPush = () => {
    if (!cloudSyncState.initialized || !cloudSyncState.username || applyingRemote || !roleStore) return;
    if (saveTimer) clearTimeout(saveTimer);
    const attempt = () => {
        saveTimer = null;
        if (!cloudSyncState.initialized || !cloudSyncState.username || applyingRemote || !roleStore) return;
        if (cloudSyncState.loading || cloudSyncState.saving) {
            saveTimer = setTimeout(attempt, 300);
            return;
        }
        void pushToCloud();
    };
    saveTimer = setTimeout(attempt, 800);
};

export const pushToCloud = async (force = false) => {
    if (!roleStore || !cloudSyncState.username) return false;
    if (cloudSyncState.loading || cloudSyncState.saving) return false;
    const snapshot = currentSnapshot();
    if (!force && snapshot === lastSyncedSnapshot) return true;
    cloudSyncState.saving = true;
    cloudSyncState.error = "";
    try {
        const root = await fetchCloudRoot();
        const record = { updatedAt: Date.now(), data: compressToBase64(snapshot) };
        root.users[cloudSyncState.username] = record;
        await writeCloudRoot(root);
        lastRemoteStamp = recordStamp(record);
        lastSyncedSnapshot = snapshot;
        cloudSyncState.lastSyncedAt = Date.now();
        return true;
    } catch (error) {
        cloudSyncState.error = messageOf(error);
        return false;
    } finally {
        cloudSyncState.saving = false;
        if (roleStore && currentSnapshot() !== lastSyncedSnapshot && !applyingRemote) {
            scheduleCloudPush();
        }
    }
};

export const pullFromCloud = async (force = false) => {
    if (!roleStore || !cloudSyncState.username) return { ok: false as const, reason: "no-user" };
    if (cloudSyncState.loading || cloudSyncState.saving) return { ok: false as const, reason: "busy" };
    cloudSyncState.loading = true;
    cloudSyncState.error = "";
    try {
        const root = await fetchCloudRoot();
        const record = root.users[cloudSyncState.username];
        if (!record) return { ok: true as const, found: false as const };
        if (!force && recordStamp(record) === lastRemoteStamp) return { ok: true as const, found: true as const, unchanged: true as const };
        // 本地有未保存的修改时，下一次自动保存会处理；不要用旧云端数据覆盖本地。
        if (!force && lastSyncedSnapshot && currentSnapshot() !== lastSyncedSnapshot) {
            return { ok: false as const, reason: "local-dirty" };
        }
        await applyCloudRecord(record);
        return { ok: true as const, found: true as const, changed: true as const };
    } catch (error) {
        cloudSyncState.error = messageOf(error);
        return { ok: false as const, reason: "error", error: cloudSyncState.error };
    } finally {
        cloudSyncState.loading = false;
    }
};

export const connectCloudUser = async (rawUsername: string) => {
    if (!roleStore) return { ok: false as const, reason: "not-initialized" };
    const username = rawUsername.trim();
    if (!username) return { ok: false as const, reason: "empty" };
    if (cloudSyncState.loading || cloudSyncState.saving) return { ok: false as const, reason: "busy" };
    // 切换用户名前，先确保当前用户名的本地修改已经存回云。
    if (cloudSyncState.username && currentSnapshot() !== lastSyncedSnapshot) {
        const saved = await pushToCloud();
        if (!saved) return { ok: false as const, reason: "save-failed", error: cloudSyncState.error };
    }
    cloudSyncState.loading = true;
    cloudSyncState.error = "";
    try {
        const root = await fetchCloudRoot();
        const record = root.users[username];
        if (!record) return { ok: true as const, found: false as const };
        await applyCloudRecord(record);
        cloudSyncState.username = username;
        localStorage.setItem(CLOUD_USER_KEY, username);
        return { ok: true as const, found: true as const };
    } catch (error) {
        cloudSyncState.error = messageOf(error);
        return { ok: false as const, reason: "error", error: cloudSyncState.error };
    } finally {
        cloudSyncState.loading = false;
    }
};

export const createCloudUser = async (rawUsername: string) => {
    if (!roleStore) return { ok: false as const, reason: "not-initialized" };
    const username = rawUsername.trim();
    if (!username) return { ok: false as const, reason: "empty" };
    if (cloudSyncState.loading || cloudSyncState.saving) return { ok: false as const, reason: "busy" };
    if (cloudSyncState.username && currentSnapshot() !== lastSyncedSnapshot) {
        const saved = await pushToCloud();
        if (!saved) return { ok: false as const, reason: "save-failed", error: cloudSyncState.error };
    }
    cloudSyncState.loading = true;
    cloudSyncState.error = "";
    try {
        const root = await fetchCloudRoot();
        if (root.users[username]) {
            return { ok: true as const, exists: true as const };
        }
        const record = createUserRecord();
        root.users[username] = record;
        await writeCloudRoot(root);
        cloudSyncState.username = username;
        localStorage.setItem(CLOUD_USER_KEY, username);
        lastRemoteStamp = recordStamp(record);
        lastSyncedSnapshot = currentSnapshot();
        cloudSyncState.lastSyncedAt = Date.now();
        return { ok: true as const, created: true as const };
    } catch (error) {
        cloudSyncState.error = messageOf(error);
        return { ok: false as const, reason: "error", error: cloudSyncState.error };
    } finally {
        cloudSyncState.loading = false;
    }
};

export const disconnectCloud = async () => {
    if (!roleStore) return false;
    if (cloudSyncState.username && currentSnapshot() !== lastSyncedSnapshot) {
        const saved = await pushToCloud();
        if (!saved) return false;
    }
    cloudSyncState.username = "";
    localStorage.removeItem(CLOUD_USER_KEY);
    lastRemoteStamp = "";
    lastSyncedSnapshot = "";
    cloudSyncState.lastSyncedAt = 0;
    cloudSyncState.error = "";
    return true;
};

export const initCloudSync = (pinia: Pinia) => {
    if (cloudSyncState.initialized) return;
    roleStore = useRoleStore(pinia);
    cloudSyncState.username = (localStorage.getItem(CLOUD_USER_KEY) || "").trim();
    cloudSyncState.initialized = true;

    roleStore.$subscribe(() => {
        if (!applyingRemote) scheduleCloudPush();
    });

    if (cloudSyncState.username) {
        void pullFromCloud();
    }

    const refreshWhenVisible = () => {
        if (document.visibilityState !== "visible") return;
        if (!cloudSyncState.username || cloudSyncState.loading || cloudSyncState.saving) return;
        void pullFromCloud();
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    pollTimer = setInterval(refreshWhenVisible, 30000);
};

export const stopCloudSyncForTest = () => {
    if (saveTimer) clearTimeout(saveTimer);
    if (pollTimer) clearInterval(pollTimer);
    saveTimer = null;
    pollTimer = null;
};
