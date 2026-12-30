import { defaultStatColumns } from "@/assets/data/setting";
import { cloneDeep } from "lodash";
import { nanoid } from "nanoid";

const DEFAULT_SKILL_BACKGROUNDS = [
    { level: 13, color: "#FC9C2D8A" },
    { level: 12, color: "#9A11988A" },
];
const LEGACY_SKILL_BACKGROUND_COLORS: Record<number, string> = {
    10: "#FC9C2D8A",
    9: "#9A11988A",
};

/**
 * 新赛季 13 重上限后，旧赛季默认的 10 重 / 9 重特殊染色改到 13 重 / 12 重：
 * 删除旧的 9/10 重项，把颜色搬到 12/13 重（已有 12/13 重配置时不覆盖）。
 */
const migrateStatBackground = (stat?: StatProfileSetting): boolean => {
    const background = stat?.background;
    if (!Array.isArray(background)) return false;
    let changed = false;
    for (const [fromLevel, toLevel] of [
        [10, 13],
        [9, 12],
    ] as const) {
        const legacy = background.find((item) => item.level === fromLevel);
        if (!legacy) continue;
        const movedColor = legacy.color || LEGACY_SKILL_BACKGROUND_COLORS[fromLevel];
        for (let index = background.length - 1; index >= 0; index--) {
            if (background[index].level === fromLevel) {
                background.splice(index, 1);
                changed = true;
            }
        }
        if (!background.some((item) => item.level === toLevel)) {
            background.push({ level: toLevel, color: movedColor });
            changed = true;
        }
    }
    return changed;
};

export const migrateLegacyStatBackgrounds = (store: {
    stat: StatProfileSetting;
    statProfiles?: StatProfile[];
}): boolean => {
    let changed = migrateStatBackground(store.stat);
    for (const profile of store.statProfiles || []) {
        if (profile?.stat && migrateStatBackground(profile.stat)) changed = true;
    }
    return changed;
};

const LEGACY_DUTY_FLOOR_LIMITS = new Set([70, 80, 90]);
/** 旧赛季的首领楼层筛选（70/80/90 层）迁移到新赛季最低档 100 层。 */
export const migrateLegacyStatBossFloorLimits = (store: {
    statBoss: { dutyFloorLimit: number | null; dutyRecordFloorLimit: number };
}): boolean => {
    let changed = false;
    if (store.statBoss.dutyFloorLimit !== null && LEGACY_DUTY_FLOOR_LIMITS.has(store.statBoss.dutyFloorLimit)) {
        store.statBoss.dutyFloorLimit = 100;
        changed = true;
    }
    if (LEGACY_DUTY_FLOOR_LIMITS.has(store.statBoss.dutyRecordFloorLimit)) {
        store.statBoss.dutyRecordFloorLimit = 100;
        changed = true;
    }
    return changed;
};

/** 魔盒物品库更新后，把已经失效的残页列清掉，并把旧的「残页N」标签统一成「页N」。 */
export const pruneInactiveShuyingPageColumns = (
    store: { stat: StatProfileSetting; statProfiles?: StatProfile[] },
    activeLevels: number[]
) => {
    const validKeys = new Set(activeLevels.map((level) => `page${level}`));
    const prune = (stat: StatProfileSetting) => {
        stat.columns = stat.columns.filter(
            (column) =>
                !(
                    column.type === "basic" &&
                    /^page\d+$/.test(String(column.key)) &&
                    !validKeys.has(String(column.key))
                )
        );
        for (const column of stat.columns) {
            if (column.type === "basic" && /^page\d+$/.test(String(column.key))) {
                column.label = `页${String(column.key).slice(4)}`;
            }
        }
    };
    prune(store.stat);
    for (const profile of store.statProfiles || []) {
        if (profile?.stat) prune(profile.stat);
    }
};

const createDefaultStatSetting = (): StatProfileSetting => ({
    enableEdit: false,
    dragSortList: [],
    enableDragSort: false,
    enableSelect: false,
    enableIndex: false,
    selectRoles: [],
    hiddenSelected: false,
    columns: cloneDeep(defaultStatColumns) as StatSetting[],
    hiddenCustomColumns: [],
    deletedCustomColumns: [],
    style: {
        color: null,
        fontSize: null,
        fontWeight: null,
    },
    background: cloneDeep(DEFAULT_SKILL_BACKGROUNDS),
    sort: [],
    skillColumnWidth: 40,
});

const createStatProfile = (name: string, stat: StatProfileSetting, isDefault = false): StatProfile => ({
    key: nanoid(),
    name,
    isDefault,
    stat: cloneDeep(stat),
});

// 用户设置，随导入导出走的
export const useSettingStore = defineStore("setting", {
    state: () => ({
        theme: "light" as "light" | "dark" | "os" | null,
        menu: {
            collapsed: false,
        },
        role: {
            meta: "server" as "server" | "cd",
        },
        stat: createDefaultStatSetting(),
        activeStatProfileKey: "" as string,
        statProfiles: [] as StatProfile[],
        statBoss: {
            collectLevel: 9 as number, // 收集等级
            hiddenCollectedSkill: true as boolean, // 隐藏已收集
            hiddenCollectedBoss: true as boolean, // 隐藏已收集
            hiddenAddon: false as boolean, // 隐藏附带的防御技能
            dutyFloorLimit: null as number | null, // 只看指定层数之后本周上班的首领
            dutyRecordFloorLimit: 100 as number, // 0表示全部，只展示指定层数之后的值班记录
        },
        map: {
            range: "last50" as "all" | "last50" | "last30",
        },
        planning: {
            mode: "recommend" as "recommend" | "assign",
            sortWeight: 0,
            maxGroupCount: 25,
            requirements: [] as { skillId: number | null; level: number | null }[],
            requiredRoleIds: [] as string[],
            excludedRoleIds: [] as string[],
            accountGroupsEnabled: false,
            accountGroups: [] as { id: string; name: string; accounts: string[] }[],
            starSkillIds: [] as number[],
            customSkillWeights: {} as Record<number, number>,
            levelWeightMultipliers: { 9: 1, 10: 2, 11: 2, 12: 2, 13: 2 } as Record<number, number>,
        },
    }),
    actions: {
        ensureStatProfiles() {
            if (!this.stat.hiddenCustomColumns) this.stat.hiddenCustomColumns = [];
            if (!this.stat.deletedCustomColumns) this.stat.deletedCustomColumns = [];
            if (!this.statProfiles?.length) {
                const profile = createStatProfile("默认", this.stat, true);
                this.statProfiles = [profile];
                this.activeStatProfileKey = profile.key;
                return;
            }

            if (!this.statProfiles.some((profile) => profile.isDefault)) {
                this.statProfiles[0].isDefault = true;
            }

            const activeProfile = this.statProfiles.find((profile) => profile.key === this.activeStatProfileKey);
            const nextProfile = activeProfile || this.statProfiles[0];
            this.activeStatProfileKey = nextProfile.key;
            this.stat = cloneDeep(nextProfile.stat);
        },
        saveActiveStatProfile() {
            const profile = this.statProfiles.find((profile) => profile.key === this.activeStatProfileKey);
            if (!profile) return;
            profile.stat = cloneDeep(this.stat);
        },
        switchStatProfile(key: string) {
            const profile = this.statProfiles.find((profile) => profile.key === key);
            if (!profile || profile.key === this.activeStatProfileKey) return;
            this.saveActiveStatProfile();
            this.activeStatProfileKey = profile.key;
            this.stat = cloneDeep(profile.stat);
        },
        renameStatProfile(key: string, name: string) {
            const profile = this.statProfiles.find((profile) => profile.key === key);
            if (!profile) return;
            profile.name = name;
        },
        duplicateStatProfile(key: string) {
            const source = this.statProfiles.find((profile) => profile.key === key);
            if (!source) return;
            this.saveActiveStatProfile();
            const profile = createStatProfile(`${source.name || "未命名方案"} 副本`, source.stat);
            this.statProfiles.push(profile);
            this.switchStatProfile(profile.key);
        },
        deleteStatProfile(key: string) {
            const profile = this.statProfiles.find((profile) => profile.key === key);
            if (!profile || profile.isDefault || this.statProfiles.length <= 1) return;

            const fallback = this.statProfiles.find((item) => item.isDefault) || this.statProfiles[0];
            this.statProfiles = this.statProfiles.filter((item) => item.key !== key);
            if (this.activeStatProfileKey === key) {
                this.activeStatProfileKey = fallback.key;
                this.stat = cloneDeep(fallback.stat);
            }
        },
    },
});
