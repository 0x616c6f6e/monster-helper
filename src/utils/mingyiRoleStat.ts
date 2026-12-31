/**
 * 茗伊「角色统计」的 role_stat.jx3dat 读取。
 *
 * userdata.db 里的 tAlertTodayVal 只是当天第一次登录时的快照；角色统计面板
 * 显示的实时百战次数则会在切角色、退出、重载插件或手动「立即保存数据」时，
 * 写进 role_stat.jx3dat。这个文件是游戏加密的 Lua 数据：
 *   - manifest.jx3dat 用固定的 AES-128-CBC key/IV 加密，里面按相对路径保存 seed；
 *   - role_stat.jx3dat 的 key 由 seed 派生，IV 只影响第一个 16 字节的容器头，
 *     从第二块开始用全零 IV 解密即可得到完整的 `return { ... }` 明文。
 *
 * 文件格式与密钥派生方式参考 lucky-jx3 的公开实现（MIT License）：
 * https://github.com/xiaoyu070427/lucky-jx3
 *
 * MIT License
 *
 * Copyright (c) 2026 lucky jx3
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

const MANIFEST_KEY = hexToBytes("8fad3877acf81efe7b2723ba888814f1");
const MANIFEST_IV = hexToBytes("8fad4761d1fad165ca658dc159c7aef2");
const ROLE_STAT_KEY_SUFFIX = asciiBytes("2PQBEDEBQEF34QDQ");
const ROLE_STAT_MANIFEST_KEY = "userdata/role_statistics/role_stat.jx3dat";

function asciiBytes(text: string): Uint8Array {
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff;
    return out;
}

function hexToBytes(hex: string): Uint8Array {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
}

// ---------------------------------------------------------------------------
// MD5（只用于从 manifest 的 seed 派生 role_stat 的 AES key）
// ---------------------------------------------------------------------------

const MD5_K = new Uint32Array([
    0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
    0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
    0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
    0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
    0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
    0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
    0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
    0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
]);
const MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];

const md5 = (input: Uint8Array): Uint8Array => {
    const paddedLength = Math.ceil((input.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLength);
    padded.set(input);
    padded[input.length] = 0x80;
    const bitLength = input.length * 8;
    const low = bitLength >>> 0;
    const high = Math.floor(bitLength / 0x100000000) >>> 0;
    padded[paddedLength - 8] = low & 0xff;
    padded[paddedLength - 7] = (low >>> 8) & 0xff;
    padded[paddedLength - 6] = (low >>> 16) & 0xff;
    padded[paddedLength - 5] = (low >>> 24) & 0xff;
    padded[paddedLength - 4] = high & 0xff;
    padded[paddedLength - 3] = (high >>> 8) & 0xff;
    padded[paddedLength - 2] = (high >>> 16) & 0xff;
    padded[paddedLength - 1] = (high >>> 24) & 0xff;

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;
    const words = new Uint32Array(16);
    for (let offset = 0; offset < paddedLength; offset += 64) {
        for (let i = 0; i < 16; i++) {
            const p = offset + i * 4;
            words[i] = (padded[p] | (padded[p + 1] << 8) | (padded[p + 2] << 16) | (padded[p + 3] << 24)) >>> 0;
        }
        let a = a0;
        let b = b0;
        let c = c0;
        let d = d0;
        for (let i = 0; i < 64; i++) {
            let f: number;
            let g: number;
            if (i < 16) {
                f = (b & c) | (~b & d);
                g = i;
            } else if (i < 32) {
                f = (d & b) | (~d & c);
                g = (5 * i + 1) % 16;
            } else if (i < 48) {
                f = b ^ c ^ d;
                g = (3 * i + 5) % 16;
            } else {
                f = c ^ (b | ~d);
                g = (7 * i) % 16;
            }
            const sum = (a + f + MD5_K[i] + words[g]) >>> 0;
            const s = MD5_S[i];
            const rotated = ((sum << s) | (sum >>> (32 - s))) >>> 0;
            const nextB = (b + rotated) >>> 0;
            a = d;
            d = c;
            c = b;
            b = nextB;
        }
        a0 = (a0 + a) >>> 0;
        b0 = (b0 + b) >>> 0;
        c0 = (c0 + c) >>> 0;
        d0 = (d0 + d) >>> 0;
    }

    const out = new Uint8Array(16);
    [a0, b0, c0, d0].forEach((word, index) => {
        out[index * 4] = word & 0xff;
        out[index * 4 + 1] = (word >>> 8) & 0xff;
        out[index * 4 + 2] = (word >>> 16) & 0xff;
        out[index * 4 + 3] = (word >>> 24) & 0xff;
    });
    return out;
};

// ---------------------------------------------------------------------------
// AES-128-CBC 解密（只解密，不做 PKCS#7 去填充；茗伊文件末尾只有 1 字节补位长度）
// ---------------------------------------------------------------------------

const AES_SBOX = new Uint8Array([
    0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
    0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
    0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
    0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
    0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
    0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
    0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
    0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
    0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
    0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
    0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
    0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
    0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
    0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
    0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
    0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
]);
const AES_INV_SBOX = new Uint8Array(256);
for (let i = 0; i < 256; i++) AES_INV_SBOX[AES_SBOX[i]] = i;
const AES_RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

const aesMul = (a: number, b: number): number => {
    let result = 0;
    while (b) {
        if (b & 1) result ^= a;
        a = a & 0x80 ? ((a << 1) ^ 0x1b) & 0xff : (a << 1) & 0xff;
        b >>= 1;
    }
    return result;
};

const aesExpandKey = (key: Uint8Array): number[][] => {
    const words: number[][] = [];
    for (let i = 0; i < 4; i++) words.push([key[i * 4], key[i * 4 + 1], key[i * 4 + 2], key[i * 4 + 3]]);
    for (let i = 4; i < 44; i++) {
        const t = words[i - 1].slice();
        if (i % 4 === 0) {
            const first = t[0];
            t[0] = AES_SBOX[t[1]] ^ AES_RCON[i / 4 - 1];
            t[1] = AES_SBOX[t[2]];
            t[2] = AES_SBOX[t[3]];
            t[3] = AES_SBOX[first];
        }
        words.push([words[i - 4][0] ^ t[0], words[i - 4][1] ^ t[1], words[i - 4][2] ^ t[2], words[i - 4][3] ^ t[3]]);
    }
    return words;
};

const aesDecryptBlock = (block: Uint8Array, words: number[][]): Uint8Array => {
    const state: number[][] = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) state[r][c] = block[r + 4 * c];
    const addRoundKey = (round: number) => {
        for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) state[r][c] ^= words[round * 4 + c][r];
    };
    const invShiftRows = () => {
        for (let r = 1; r < 4; r++) state[r] = state[r].slice(-r).concat(state[r].slice(0, -r));
    };
    const invSubBytes = () => {
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) state[r][c] = AES_INV_SBOX[state[r][c]];
    };
    addRoundKey(10);
    for (let round = 9; round >= 1; round--) {
        invShiftRows();
        invSubBytes();
        addRoundKey(round);
        for (let c = 0; c < 4; c++) {
            const a0 = state[0][c];
            const a1 = state[1][c];
            const a2 = state[2][c];
            const a3 = state[3][c];
            state[0][c] = aesMul(a0, 14) ^ aesMul(a1, 11) ^ aesMul(a2, 13) ^ aesMul(a3, 9);
            state[1][c] = aesMul(a0, 9) ^ aesMul(a1, 14) ^ aesMul(a2, 11) ^ aesMul(a3, 13);
            state[2][c] = aesMul(a0, 13) ^ aesMul(a1, 9) ^ aesMul(a2, 14) ^ aesMul(a3, 11);
            state[3][c] = aesMul(a0, 11) ^ aesMul(a1, 13) ^ aesMul(a2, 9) ^ aesMul(a3, 14);
        }
    }
    invShiftRows();
    invSubBytes();
    addRoundKey(0);
    const out = new Uint8Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[r + 4 * c] = state[r][c];
    return out;
};

const aesCbcDecrypt = (raw: Uint8Array, key: Uint8Array, iv: Uint8Array): Uint8Array => {
    const words = aesExpandKey(key);
    const usable = raw.length - (raw.length % 16);
    const out = new Uint8Array(usable);
    let previous: Uint8Array = iv;
    for (let offset = 0; offset < usable; offset += 16) {
        const block = raw.subarray(offset, offset + 16);
        const decrypted = aesDecryptBlock(block, words);
        for (let i = 0; i < 16; i++) out[offset + i] = decrypted[i] ^ previous[i];
        previous = block;
    }
    return out;
};

// ---------------------------------------------------------------------------
// role_stat 明文是 Lua table 字面量（`return { ... }`），只做数据解析，不执行代码
// ---------------------------------------------------------------------------

class LuaTextParser {
    private pos = 0;

    constructor(private readonly text: string) {}

    parse(): unknown {
        this.skipSpace();
        if (this.text.startsWith("return", this.pos)) this.pos += 6;
        return this.parseValue();
    }

    private skipSpace(): void {
        while (this.pos < this.text.length && /\s/.test(this.text[this.pos])) this.pos++;
    }

    private parseValue(): unknown {
        this.skipSpace();
        const ch = this.text[this.pos];
        if (ch === "{") return this.parseTable();
        if (ch === '"' || ch === "'") return this.parseString();
        if (ch === "-" || ch === "+" || ch === "." || (ch >= "0" && ch <= "9")) return this.parseNumber();
        const ident = /^[A-Za-z_][A-Za-z0-9_]*/.exec(this.text.slice(this.pos));
        if (ident) {
            this.pos += ident[0].length;
            if (ident[0] === "true") return true;
            if (ident[0] === "false") return false;
            if (ident[0] === "nil") return null;
        }
        throw new Error(`无法解析茗伊角色统计 Lua 数据（位置 ${this.pos}）`);
    }

    private parseNumber(): number {
        const match = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(this.text.slice(this.pos));
        if (!match) throw new Error(`无法解析茗伊角色统计数字（位置 ${this.pos}）`);
        this.pos += match[0].length;
        return Number(match[0]);
    }

    private parseString(): string {
        const quote = this.text[this.pos++];
        let out = "";
        while (this.pos < this.text.length) {
            const ch = this.text[this.pos++];
            if (ch === quote) return out;
            if (ch !== "\\") {
                out += ch;
                continue;
            }
            const escape = this.text[this.pos++];
            if (escape === undefined) break;
            switch (escape) {
                case "a":
                    out += "\x07";
                    break;
                case "b":
                    out += "\b";
                    break;
                case "f":
                    out += "\f";
                    break;
                case "n":
                    out += "\n";
                    break;
                case "r":
                    out += "\r";
                    break;
                case "t":
                    out += "\t";
                    break;
                case "v":
                    out += "\v";
                    break;
                case "x": {
                    const hex = /^[0-9A-Fa-f]{0,2}/.exec(this.text.slice(this.pos))![0];
                    this.pos += hex.length;
                    out += String.fromCharCode(parseInt(hex || "0", 16));
                    break;
                }
                default:
                    if (escape >= "0" && escape <= "9") {
                        let digits = escape;
                        while (digits.length < 3 && this.text[this.pos] >= "0" && this.text[this.pos] <= "9") {
                            digits += this.text[this.pos++];
                        }
                        out += String.fromCharCode(parseInt(digits, 10));
                    } else {
                        out += escape;
                    }
            }
        }
        throw new Error("茗伊角色统计里的字符串没有闭合");
    }

    private parseTable(): Record<string, unknown> {
        this.pos++; // {
        const out: Record<string, unknown> = {};
        let arrayIndex = 1;
        while (true) {
            this.skipSpace();
            if (this.text[this.pos] === "}") {
                this.pos++;
                return out;
            }
            let key: string;
            if (this.text[this.pos] === "[") {
                this.pos++;
                key = String(this.parseValue());
                this.skipSpace();
                if (this.text[this.pos++] !== "]") throw new Error("茗伊角色统计里的表键缺少 ]");
                this.skipSpace();
                if (this.text[this.pos++] !== "=") throw new Error("茗伊角色统计里的表键缺少 =");
            } else {
                const save = this.pos;
                const ident = /^[A-Za-z_][A-Za-z0-9_]*/.exec(this.text.slice(this.pos));
                if (ident) {
                    this.pos += ident[0].length;
                    this.skipSpace();
                    if (this.text[this.pos] === "=") {
                        this.pos++;
                        key = ident[0];
                    } else {
                        this.pos = save;
                        key = String(arrayIndex++);
                    }
                } else {
                    key = String(arrayIndex++);
                }
            }
            out[key] = this.parseValue();
            this.skipSpace();
            if (this.text[this.pos] === "," || this.text[this.pos] === ";") {
                this.pos++;
                continue;
            }
            if (this.text[this.pos] === "}") {
                this.pos++;
                return out;
            }
            throw new Error("茗伊角色统计里的表项缺少分隔符");
        }
    }
}

const decodeGbk = (bytes: Uint8Array): string => new TextDecoder("gbk").decode(bytes);

const readSeedFromManifest = (manifestRaw: Uint8Array): string => {
    const plain = aesCbcDecrypt(manifestRaw, MANIFEST_KEY, MANIFEST_IV);
    const text = decodeGbk(plain);
    const escapedKey = ROLE_STAT_MANIFEST_KEY.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let match = new RegExp(`\\["${escapedKey}"\\]\\s*=\\s*"([0-9A-Fa-f]{32})"`).exec(text);
    if (!match) match = /\["[^"]*role_stat\.jx3dat"\]\s*=\s*"([0-9A-Fa-f]{32})"/.exec(text);
    if (!match) throw new Error("茗伊 manifest.jx3dat 里没有角色统计的密钥");
    return match[1];
};

const deriveRoleStatKey = (seed: string): Uint8Array => {
    const seedBytes = asciiBytes(seed);
    const transformed = new Uint8Array(seedBytes.length + ROLE_STAT_KEY_SUFFIX.length);
    for (let i = 0; i < seedBytes.length; i++) {
        const byte = seedBytes[i];
        transformed[i] = byte >= 0x42 && byte <= 0x7f ? byte - 2 : byte;
    }
    transformed.set(ROLE_STAT_KEY_SUFFIX, seedBytes.length);
    return md5(transformed);
};

const readMonsterValue = (monster: unknown, index: number): number => {
    if (!monster || typeof monster !== "object") return NaN;
    if (Array.isArray(monster)) return Number(monster[index - 1]);
    const table = monster as Record<string, unknown>;
    return Number(table[String(index)] ?? table[index]);
};

/**
 * 解密并解析一份茗伊 role_stat.jx3dat。
 * 返回 GUID -> 当前周（是否过期由调用方判断）的剩余次数与记录时间。
 */
export const parseMingyiRoleStatProgress = (
    roleStatRaw: Uint8Array,
    manifestRaw: Uint8Array
): Map<string, MonsterProgress> => {
    const seed = readSeedFromManifest(manifestRaw);
    const key = deriveRoleStatKey(seed);
    const plain = aesCbcDecrypt(roleStatRaw, key, new Uint8Array(16));
    if (plain.length <= 24) throw new Error("茗伊 role_stat.jx3dat 内容为空");
    let text = decodeGbk(plain.subarray(16));
    if (!/^\s*(?:return\s*)?\{/.test(text)) {
        // 极少数版本的容器头长度可能不是 16 字节；从完整明文里找 return 表。
        text = decodeGbk(plain);
    }
    const parsed = new LuaTextParser(text).parse();
    if (!parsed || typeof parsed !== "object") throw new Error("茗伊 role_stat.jx3dat 格式不正确");

    const rows: Array<[string, Record<string, unknown>]> = [];
    const root = parsed as Record<string, unknown>;
    if (typeof root.guid === "string") {
        rows.push([root.guid, root]);
    } else {
        for (const [guid, row] of Object.entries(root)) {
            if (/^\d+$/.test(guid) && row && typeof row === "object") {
                rows.push([guid, row as Record<string, unknown>]);
            }
        }
    }

    const result = new Map<string, MonsterProgress>();
    for (const [keyGuid, row] of rows) {
        const guid = typeof row.guid === "string" && row.guid ? row.guid : keyGuid;
        if (!/^\d+$/.test(guid)) continue;
        const random = readMonsterValue(row.monster, 1);
        const directed = readMonsterValue(row.monster, 2);
        const time = Number(row.time);
        if (
            !Number.isFinite(random) ||
            !Number.isFinite(directed) ||
            !Number.isFinite(time) ||
            random < 0 ||
            directed < 0 ||
            time <= 0
        ) {
            continue;
        }
        result.set(guid, { random, directed, time, source: "role-stat" });
    }
    return result;
};
