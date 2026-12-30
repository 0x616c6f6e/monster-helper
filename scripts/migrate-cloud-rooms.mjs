// 把旧版 sync.json 里的每个云用户名迁移到 rooms/<SHA-256>.json。
// 只创建还不存在的房间文件，不覆盖任何已存在的房间；旧 sync.json 保留作备份。
// 用法：GITHUB_DATA_SYNC_TOKEN=... node scripts/migrate-cloud-rooms.mjs
import { createHash } from "node:crypto";

const token =
    process.env.GITHUB_DATA_SYNC_TOKEN ||
    process.env.CLOUD_DATA_TOKEN ||
    process.env.DSH_SECRET_GITHUB_DATA_SYNC_TOKEN ||
    "";
if (!token) throw new Error("缺少 GITHUB_DATA_SYNC_TOKEN（需要 monster-helper-data 的 Contents 读写权限）");

const repo = process.env.CLOUD_DATA_REPO || "mizukico/monster-helper-data";
const branch = process.env.CLOUD_DATA_BRANCH || "main";
const api = `https://api.github.com/repos/${repo}`;
const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "monster-helper-migrate-cloud-rooms",
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const roomPath = (username) =>
    `rooms/${createHash("sha256").update(username, "utf8").digest("hex")}.json`;
const contentsUrl = (path) =>
    `${api}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;

const readTextFile = async (path) => {
    const response = await fetch(`${contentsUrl(path)}?ref=${encodeURIComponent(branch)}&t=${Date.now()}`, {
        headers,
        cache: "no-store",
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`读取 ${path} 失败：HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
    const file = await response.json();
    let content = file.content || "";
    if (!content) {
        const blobResponse = await fetch(`${api}/git/blobs/${file.sha}`, { headers, cache: "no-store" });
        if (!blobResponse.ok) throw new Error(`读取 ${path} blob 失败：HTTP ${blobResponse.status}`);
        content = (await blobResponse.json()).content || "";
    }
    return Buffer.from(content.replace(/\s+/g, ""), "base64").toString("utf8");
};

const writeRoom = async (path, payload) => {
    const response = await fetch(contentsUrl(path), {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
            message: `Migrate cloud room to ${path}`,
            content: Buffer.from(JSON.stringify(payload)).toString("base64"),
            branch,
        }),
    });
    if (response.status === 409 || response.status === 422) return false;
    if (!response.ok) throw new Error(`写入 ${path} 失败：HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
    return true;
};

const legacyText = await readTextFile("sync.json");
if (!legacyText) throw new Error("旧 sync.json 不存在");
const legacy = JSON.parse(legacyText);
const usernames = Object.keys(legacy.users || {});
let created = 0;
let skipped = 0;
for (const username of usernames) {
    const path = roomPath(username);
    if (await readTextFile(path)) {
        skipped++;
        continue;
    }
    const user = legacy.users[username];
    const payload = {
        version: 1,
        username,
        updatedAt: Number(user.updatedAt) || Date.now(),
        data: user.data,
    };
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            if (await writeRoom(path, payload)) created++;
            else skipped++;
            break;
        } catch (error) {
            if (attempt === 2) throw error;
            await sleep(800 * (attempt + 1));
        }
    }
}
console.log(`cloud rooms migrated: ${created} created, ${skipped} skipped (already existed), ${usernames.length} total`);
