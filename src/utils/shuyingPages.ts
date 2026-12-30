import { reactive } from "vue";
import { url } from "@/assets/data/jx3box";

/**
 * 武技殊影残页：物品库来自魔盒 `item/search?keyword=殊影残页` 的构建期快照
 * （public/data/monster/shuying-pages.json，Pages workflow 每天刷新）。
 * 等级、名称、图标和是否有效全部从快照动态读取：失效后品质变为最低灰色（接口为 null），
 * 以后赛季新增更高等级残页也不需要改代码。
 */
export const SHUYING_PAGE_BOOK_ID_BASE = 910000;
export const SHUYING_PAGE_ICON_ID = 12461;
const ACTIVE_CACHE_KEY = "mh-shuying-pages-active-v1";

export interface ShuyingPageInfo {
    level: number;
    name: string;
    iconId: number;
    quality: number;
}

export const getShuyingPageBookId = (level: number) => SHUYING_PAGE_BOOK_ID_BASE + level;
export const isShuyingPageBookId = (id: number) =>
    id > SHUYING_PAGE_BOOK_ID_BASE && id <= SHUYING_PAGE_BOOK_ID_BASE + 99;

const CN_DIGITS: Record<string, number> = {
    零: 0,
    〇: 0,
    一: 1,
    壹: 1,
    二: 2,
    贰: 2,
    两: 2,
    三: 3,
    叁: 3,
    四: 4,
    肆: 4,
    五: 5,
    伍: 5,
    六: 6,
    陆: 6,
    七: 7,
    柒: 7,
    八: 8,
    捌: 8,
    九: 9,
    玖: 9,
};
const CN_UNITS: Record<string, number> = {
    十: 10,
    拾: 10,
    百: 100,
    佰: 100,
};

const parseChineseNumber = (text: string) => {
    let total = 0;
    let current = 0;
    let seen = false;
    for (const char of text) {
        if (char in CN_DIGITS) {
            current = CN_DIGITS[char];
            seen = true;
            continue;
        }
        if (char in CN_UNITS) {
            const unit = CN_UNITS[char];
            total += (current || 1) * unit;
            current = 0;
            seen = true;
            continue;
        }
        break;
    }
    return seen ? total + current : 0;
};

/** 示例：殊影残页·玖 → 9、殊影残页·拾 → 10、殊影残页·拾壹 → 11（兼容阿拉伯数字）。 */
export const parseShuyingPageLevelFromName = (name: string) => {
    const matched = name.match(/^殊影残页·([0-9０-９零〇一二三四五六七八九十百壹贰叁肆伍陆柒捌玖拾佰两]+)/);
    if (!matched) return 0;
    const token = matched[1];
    if (/^[0-9０-９]+$/.test(token)) {
        const digits = token.replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0));
        return Number(digits);
    }
    return parseChineseNumber(token);
};

const readCachedPages = (): ShuyingPageInfo[] => {
    try {
        if (typeof localStorage === "undefined") return [];
        const parsed = JSON.parse(localStorage.getItem(ACTIVE_CACHE_KEY) || "null");
        const pages = parsed?.activePages;
        if (!Array.isArray(pages)) return [];
        return pages.filter(
            (page): page is ShuyingPageInfo =>
                page && Number(page.level) > 0 && typeof page.name === "string" && typeof page.quality === "number"
        );
    } catch {
        return [];
    }
};

export const shuyingPagesState = reactive({
    loaded: false,
    error: "",
    activePages: readCachedPages() as ShuyingPageInfo[],
});

let loadPromise: Promise<void> | null = null;

/** 读取魔盒物品库快照；品质为空/灰色或描述失效的旧残页不计入 activePages。 */
export const ensureShuyingPages = () => {
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
        try {
            const response = await fetch(`${url.node}/monster/shuying-pages.json`, { cache: "no-store" });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const json = await response.json();
            const rows = json?.data?.data || json?.data || [];
            if (!Array.isArray(rows) || !rows.length) throw new Error("物品库快照为空");
            const byLevel = new Map<number, ShuyingPageInfo>();
            for (const item of rows) {
                const name = String(item?.Name || "");
                const level = parseShuyingPageLevelFromName(name);
                if (!level) continue;
                const quality = Number(item.Quality);
                const desc = String(item.Desc || "");
                // 失效后品质变成最低的灰色品质（接口里为 null）；魔盒里的有效残页是蓝色品质 3。
                const usable =
                    item.Quality !== null && item.Quality !== undefined && Number.isFinite(quality) && quality >= 2 &&
                    !/年久失效|已失效|无法使用/.test(desc);
                if (!usable) continue;
                const iconId = Number(item.IconID) || SHUYING_PAGE_ICON_ID;
                if (!byLevel.has(level)) byLevel.set(level, { level, name, iconId, quality });
            }
            shuyingPagesState.activePages = Array.from(byLevel.values()).sort((a, b) => b.level - a.level);
            shuyingPagesState.error = "";
            try {
                localStorage.setItem(ACTIVE_CACHE_KEY, JSON.stringify({ activePages: shuyingPagesState.activePages }));
            } catch {
                // localStorage 不可用时只影响离线缓存，不影响本次显示。
            }
        } catch (error) {
            shuyingPagesState.error = error instanceof Error ? error.message : String(error);
            // 读取失败时保留上一次成功同步的 activePages（缓存），不改用写死的等级。
        } finally {
            shuyingPagesState.loaded = true;
        }
    })();
    return loadPromise;
};
