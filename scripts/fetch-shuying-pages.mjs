// 同步魔盒物品库：抓全「殊影残页」搜索结果（接口每页 10 条，会自动翻页）。
// 用法：node scripts/fetch-shuying-pages.mjs public/data/monster/shuying-pages.json
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const keyword = encodeURIComponent("殊影残页");
const output = process.argv[2] || "public/data/monster/shuying-pages.json";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchJson = async (url) => {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const response = await fetch(url, {
                headers: { "User-Agent": "monster-helper/1.0 (+https://mizu77-dsh.github.io/monster-helper/)" },
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            lastError = error;
            await sleep(800 * (attempt + 1));
        }
    }
    throw lastError;
};

const items = new Map();
let total = Infinity;
for (let page = 1; page <= 50 && items.size < total; page++) {
    const json = await fetchJson(`https://node.jx3box.com/item/search?keyword=${keyword}&page=${page}`);
    const rows = Array.isArray(json?.data?.data) ? json.data.data : [];
    total = Number(json?.data?.total) || 0;
    if (!rows.length) break;
    for (const item of rows) {
        items.set(String(item?.id ?? item?.SourceID ?? item?.Name), item);
    }
    if (rows.length < (Number(json?.data?.per_page) || 10)) break;
}
if (!items.size) throw new Error("魔盒物品库没有返回任何残页");
const merged = {
    code: 200,
    msg: "success",
    data: { total: items.size, per_page: items.size, data: Array.from(items.values()) },
};
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(merged, null, 2), "utf8");
console.log(`shuying pages synced: ${items.size} items -> ${output}`);
