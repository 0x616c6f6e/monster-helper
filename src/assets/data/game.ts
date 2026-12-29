import { useGameStore } from "@/store/game";
import { getSearchKey } from "@/utils/search";

export const bookIconId = [245, 92, 241, 244, 388] as const;

/**
 * 技能等级标签
 * 用于渲染技能列表以及OCR用于识别技能重数~
 */
export const skillLevelLabel = [
    "未学习",
    "一重",
    "二重",
    "三重",
    "四重",
    "五重",
    "六重",
    "七重",
    "八重",
    "九重",
    "十重",
    "十一重",
    "十二重",
    "十三重",
    "十四重",
    "十五重",
    "十六重",
    "十七重",
    "十八重",
    "十九重",
    "二十重",
] as const;

export type SkillLevelLabel = (typeof skillLevelLabel)[number];

/**
 * boss列表声明
 * alias: boss别名
 * skillAlias: 技能表里boss的名称
 * coef: boss技能全收集的boss精耐分配系数数组，如果是二维数组，则第一项为女号，第二项为男号
 * 数据来源：
 * https://www.jx3box.com/fb/95409#directory-17
 * https://www.jx3box.com/fb/105250
 */
const _bossList = [
    {
        name: "卫栖梧",
        alias: ["老卫"],
        skillAlias: "卫栖梧",
        coef: [0.3, 0.7],
    },
    {
        name: "牡丹",
        alias: [],
        skillAlias: "牡丹",
        coef: [0.8, 0.2],
    },
    {
        name: "谢云流",
        alias: ["老谢"],
        skillAlias: "谢云流",
        coef: [0.5, 0.5],
    },
    {
        name: "提多罗吒",
        alias: [],
        skillAlias: "提多罗吒",
        coef: [0.2, 0.8],
    },
    {
        name: "武逸青",
        alias: ["三王", "萧沙"],
        skillAlias: "武逸青、胡鞑、萧沙",
        coef: [0.2, 0.8],
    },
    {
        name: "阿基修斯",
        alias: [],
        skillAlias: "阿基修斯",
        coef: [0.5, 0.5],
    },
    {
        name: "悉达罗摩",
        alias: [],
        skillAlias: "悉达罗摩",
        coef: [0.7, 0.3],
    },
    {
        name: "萧武宗",
        alias: [],
        skillAlias: "萧武宗",
        coef: [0.4, 0.6],
    },
    {
        name: "武雪散",
        alias: [],
        skillAlias: "武雪散",
        coef: [0.4, 0.6],
    },
    {
        name: "迟驻",
        alias: ["柱子哥"],
        skillAlias: "迟驻",
        coef: [0.6, 0.4],
    },
    {
        name: "韦柔丝",
        alias: [],
        skillAlias: "韦柔丝",
        coef: [0.4, 0.6],
    },
    {
        name: "程沐华",
        alias: [],
        skillAlias: "程沐华",
        coef: [0.8, 0.2],
    },
    {
        name: "鬼影小次郎",
        alias: [],
        skillAlias: "鬼影小次郎",
        coef: [0.7, 0.3],
    },
    {
        name: "冯度",
        alias: [],
        skillAlias: "冯度",
        coef: [0.7, 0.3],
    },
    {
        name: "华鹤炎",
        alias: ["华子"],
        skillAlias: "华鹤炎",
        coef: [0.3, 0.7],
    },
    {
        name: "罗翼",
        alias: [],
        skillAlias: "罗翼",
        coef: [0.2, 0.8],
    },
    {
        name: "钱宗龙",
        alias: [],
        skillAlias: "钱宗龙、杜姬欣",
        coef: [
            [0.7, 0.3],
            [0.3, 0.7],
        ],
    },
    {
        name: "方宇谦",
        alias: [],
        skillAlias: "方宇谦",
        coef: [0.7, 0.3],
    },
    {
        name: "陆寻",
        alias: [],
        skillAlias: "陆寻",
        coef: [0.1, 0.9],
    },
    {
        name: "秦雷",
        alias: [],
        skillAlias: "秦雷",
        coef: [0.3, 0.7],
    },
    {
        name: "上衫勇刀",
        alias: [],
        skillAlias: "上衫勇刀",
        coef: [0.2, 0.8],
    },
    {
        name: "肖童",
        alias: [],
        skillAlias: "肖童",
        coef: [0.8, 0.2],
    },
    {
        name: "源明雅",
        alias: [],
        skillAlias: "源明雅",
        coef: [1, 0],
    },
    {
        name: "钱南撰",
        alias: [],
        skillAlias: "钱南撰",
        coef: [0.4, 0.6],
    },
    {
        name: "恶战灵霄峡",
        alias: [],
        skillAlias: "恶战",
        coef: null,
    },
    {
        name: "恶战日轮山城",
        alias: [],
        skillAlias: "恶战",
        coef: null,
    },
    {
        name: "司徒一一",
        alias: [],
        skillAlias: "司徒一一",
        coef: [0.7, 0.3],
    },
    {
        name: "阿依努尔",
        alias: [],
        skillAlias: "阿依努尔",
        coef: [0.4, 0.6],
    },
    {
        name: "拓跋思南",
        alias: [],
        skillAlias: "拓跋思南",
        coef: [0.2, 0.8],
    },
    {
        name: "谢云流（青年）",
        alias: [],
        skillAlias: "谢云流·青年",
        coef: [0.5, 0.5],
    },
    {
        name: "公孙二娘",
        alias: [],
        skillAlias: "公孙二娘",
        coef: [0.8, 0.2],
    },
    {
        name: "程沐华（青年）",
        alias: [],
        skillAlias: "程沐华·青年",
        coef: [0.8, 0.2],
        extraDrop: ["程沐华"],
    },
    {
        name: "韦柔丝（困境）",
        alias: [],
        skillAlias: "韦柔丝·困境",
        coef: [0.2, 0.8],
        extraDrop: ["韦柔丝"],
    },
    {
        name: "肖红",
        alias: [],
        skillAlias: "肖红",
        coef: [0.8, 0.2],
        extraDrop: ["肖童"],
    },
    {
        name: "罗伊客",
        alias: [],
        skillAlias: "罗伊客",
        coef: [0.4, 0.6],
    },
    // 50 级第一赛季新增首领（线上文章 boss-list 尚未更新，先补本地）
    // 精耐系数来自 jx3box《50级·百战异闻录第一赛季》新增收集表：
    // 哈桑 精神0.3/耐力0.7，雨卓承 0.6/0.4，雨卓承·隐居 0.6/0.4
    {
        name: "哈桑",
        alias: [],
        skillAlias: "哈桑",
        coef: [0.3, 0.7],
    },
    {
        name: "雨卓承",
        alias: [],
        skillAlias: "雨卓承",
        coef: [0.6, 0.4],
    },
    {
        name: "雨卓承·隐居",
        alias: [],
        skillAlias: "雨卓承·隐居",
        coef: [0.6, 0.4],
    },
] as const;

export const bossList = computed(() => {
    // 线上数据放在文章里，如果能获取到这些数据就用这些，免得赛季更新还要发版
    let source: any[] = useGameStore().bossList as any[];
    if (!source.length) source = [..._bossList];
    else {
        // 线上 boss-list 文章更新会滞后：把本地新补的首领合并进去
        const localOnly = _bossList.filter((local) => !source.some((remote: any) => remote.name === local.name));
        if (localOnly.length) source = [...source, ...localOnly];
    }
    return source.map((boss) => ({
        ...boss,
        searchKey: getSearchKey(boss.name, ...boss.alias),
    }));
});

export const getBossExtraDrop = (bossName: string) => {
    const remoteBoss = bossList.value.find((boss) => boss.name === bossName);
    if (remoteBoss && "extraDrop" in remoteBoss) return [...remoteBoss.extraDrop];
    const localBoss = _bossList.find((boss) => boss.name === bossName);
    if (localBoss && "extraDrop" in localBoss) return [...localBoss.extraDrop];
    return undefined;
};

export type BossName = (typeof bossList.value)[number]["name"];

/** 50 级第一赛季的基础精神/耐力上限（旧赛季为 10000） */
export const baseSpiritEndurance = 1000;

/**
 * boss技能全收集的等级精耐系数
 * 用于计算角色精耐
 */
export const levelSpiritEnduranceCoef = [0, 80, 80, 80, 80, 80, 160, 240, 400, 600, 900, 1800, 1900, 3600] as const;

/**
 * 新版“重数收集”成就：首次收集 3/10/20 本相同重数的招式增加精神与耐力上限。
 * 收集是包含关系：有 N 重技能时，也视为已收集 1..N 重各一本；
 * 每一档按当前重数及以上的技能数量独立判断，同一重数达到多档时可叠加；
 * 表内数值依次为「重数」对应的 3 本 / 10 本 / 20 本档加成。
 */
export const sameLevelCollectThresholds = [3, 10, 20] as const;
export const sameLevelCollectBonus = [
    [0, 0, 0],
    [100, 120, 180],
    [150, 180, 270],
    [200, 240, 360],
    [250, 300, 450],
    [300, 360, 540],
    [350, 420, 630],
    [400, 480, 720],
    [500, 600, 900],
    [800, 960, 1440],
    [1000, 1200, 1800],
    [1200, 1440, 2160],
    [1400, 1680, 2520],
    [1600, 1920, 2880],
] as const;

/** 当前百战赛季的最高招式重数（新版为十三重） */
export const MAX_SKILL_LEVEL = 13;

/**
 * 不计算精耐的技能列表
 */
export const noSpiritEnduranceSkills = new Set([
    33602, // 枪法蝮蛇
    33601, // 毒指功
    35136, // 蛮熊碎颅击
    35137, // 水遁水流闪
    30619, // 冲炎枪
    39307, // 阴雷之种
]);

/**
 * 不计入3本高等级技能涨精耐的技能
 */
export const noThreeLevelSpiritEnduranceSkills = new Set([
    39292, // 逆波式
    39293, // 夜叉浮乐
    39294, // 铁猬
    39295, // 海龙御劲
    39296, // 俯阵熊突
    39297, // 麒麟遁甲
    39298, // 绝地反击
]);

export const addonSkillMap = new Map<number, number>([
    [30137, 39292], // 定波 -> 逆波
    [35132, 39293], // 鲨之息 -> 夜叉浮乐
    [30750, 39294], // 枪法铁林 -> 铁猬
    [30587, 39295], // 归潮长生法 -> 海龙御劲
    [35139, 39296], // 角抵技巧 -> 俯阵熊突
    [30542, 39297], // 五行术土遁 -> 麒麟遁甲
    [30687, 39298], // 帝骖 -> 绝地反击
]);

/** 可交易的技能列表，暂时没有数据 */
export const tradeableSkills = new Set([]);

/** 性别不同技能替换表 */
export const genderSkillReplaceMap: Map<number, number> = new Map([
    [30604, 30676], // 巨猿劈山 -> 剑心通明
    [30676, 30604], // 剑心通明 -> 巨猿劈山
    [30687, 30765], // 帝骖龙翔 -> 顽抗
    [30765, 30687], // 顽抗 -> 帝骖龙翔
    [35136, 35137], // 蛮熊碎颅击 -> 水遁水流闪
]);

/** 技能权重，权重越高说明该技能越重要 */
export const skillWeights: Map<number, number> = new Map([
    [30592, 20], // 一闪天诛
    [30787, 20], // 黑煞落贪狼
    [30536, 5], // 特制金疮药
    [30131, 2], // 破裂
    [30782, 5], // 霞月长针
    [30670, 5], // 毓秀灵药
    [30676, 3], // 剑心通明
    [30947, 3], // 万蛇骨
    [30741, 8], // 花钱消灾
    [30606, 8], // 斗转金移
    [30582, 4], // 漾剑式
    [30608, 5], // 万花金疮药
    [30822, 3], // 土崩炸弹
    [30793, 20], // 飞云回转刀
    [30620, 6], // 阴阳术退散
    [30815, 5], // 陀螺曲静壁
    [30696, 8], // 兔死狐悲
    [35133, 5], // 三个铜钱
    [35135, 5], // 乾坤一掷
    [35136, 5], // 蛮熊碎颅击
    [36713, 15], // 厄毒爆发
    [37672, 5], // 坠龙惊鸿
    [39215, 20], // 引燃
    [39305, 5], // 泉映幻歌
    [39306, 8], // 火焰之种
    [39307, 8], // 阴雷之种
    [39310, 5], // 悬命线
    [41013, 8], // 流霞点绛
    [41015, 5], // 云海听弦
    [41017, 3], // 无我无剑式
]);

export const bookLearnCost = [
    null, // 0级
    { level: 1, cost: 1 }, // 0 -> 1
    { level: 1, cost: 2 }, // 1 -> 2
    { level: 1, cost: 5 }, // 2 -> 3
    { level: 2, cost: 1 }, // 3 -> 4
    { level: 3, cost: 1 }, // 4 -> 5
    { level: 4, cost: 1 }, // 5 -> 6
    { level: 4, cost: 2 }, // 6 -> 7
    { level: 4, cost: 5 }, // 7 -> 8
    null, // 8 -> 9 不能通过通本
    null, // 9 -> 10 不能通过通本
];

/** 新版「百战招式要诀通本·详解」在站内用作虚拟要诀 id（不对应任何已有技能）。 */
export const TONGBEN_JIEXI_BOOK_ID = 900001;
/** 换将之印在角色仓库列表中的虚拟要诀 id（数量来自角色 exchangeSealCount）。 */
export const EXCHANGE_SEAL_BOOK_ID = 900002;

export const teachSpritEnduranceRequire = [
    null, // 0重无需传功
    15000, // 1重
    22000, // 2重
    33000, // 3重
    45000, // 4重
    80000, // 5重
    110000, // 6重
    180000, // 7重
];
