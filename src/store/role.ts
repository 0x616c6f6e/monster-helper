import {
    baseSpiritEndurance,
    bossList,
    levelSpiritEnduranceCoef,
    MAX_SKILL_LEVEL,
    noSpiritEnduranceSkills,
    noThreeLevelSpiritEnduranceSkills,
    sameLevelCollectBonus,
    sameLevelCollectThresholds,
    teachSpritEnduranceRequire,
} from "@/assets/data/game";
import { useGameStore } from "./game";
import { chain, countBy } from "lodash";
import { useSettingStore } from "./setting";
import { setCustomRoleValue } from "@/utils/stat-custom";

interface SpiritAndEnduranceCalcResult {
    spirit: number;
    endurance: number;
    teach: string[][];
    /** 仅「同重数招式收集」提供的精耐奖励（不含基础 1000）。 */
    sameLevelCollectSpiritEndurance: number;
    bossSpiritEndurance: Record<
        string,
        {
            spirit: number;
            endurance: number;
            collectLevel: number;
            collectCount: number;
            collectTotal: number;
        }
    >;
}
const spiritAndEnduranceCache = new Map<string, ComputedRef<SpiritAndEnduranceCalcResult>>();

const skillLevelMapCache = new Map<string, ComputedRef<Record<number, number>>>();
const roleBookMapCache = new Map<string, ComputedRef<Record<number, Record<number, number>>>>();

// 用户角色数据
export const useRoleStore = defineStore("role", {
    state: () => ({
        roles: [] as Role[],
        accountOrder: [] as string[],
        /** 已手动「屏蔽统计」的角色 GUID：后续手动/自动导入跳过。 */
        blockedGuids: [] as string[],
    }),
    actions: {
        isGuidBlocked(guid: string | undefined) {
            return Boolean(guid && (this.blockedGuids || []).includes(guid));
        },
        blockGuid(guid: string | undefined) {
            if (!guid) return;
            if (!this.blockedGuids) this.blockedGuids = [];
            if (!this.blockedGuids.includes(guid)) this.blockedGuids.push(guid);
        },
        unblockGuid(guid: string | undefined) {
            if (!guid) return;
            this.blockedGuids = (this.blockedGuids || []).filter((item) => item !== guid);
        },
        /** 角色数据被整体替换（云同步 / 导入覆盖）后，丢弃按角色 id 缓存的计算结果。 */
        clearCalcCaches() {
            spiritAndEnduranceCache.clear();
            skillLevelMapCache.clear();
            roleBookMapCache.clear();
        },
        resetCd() {
            const customColumns = useSettingStore().stat.columns.filter((item) => item.type === "custom" && item.refresh) as CustomStatSetting[];
            this.roles.forEach((role) => {
                role.cd = false; // 重置百战CD
                role.cdRemark = ""; // 重置百战CD备注
                delete role.cdRemarkAuto;
                delete role.monsterProgress; // 清掉上周的茗伊次数快照
                role.teachCount = 20; // 重置传功计数
                role.taughtCount = 0; // 重置被传功计数
                customColumns.forEach((column) => {
                    setCustomRoleValue(role, column, column.default);
                });

            });
        },
        deleteRole(id: string) {
            const index = this.roles.findIndex((r) => r.id === id);
            if (index === -1) return;
            this.roles.splice(index, 1);
        },
        updateRole(id: string, payload: Partial<Role>) {
            const role = this.roles.find((r) => r.id === id);
            if (!role) return;
            Object.assign(role, payload);
        },
        getRoleById(id: string) {
            return this.roles.find((r) => r.id === id);
        },
        _getSkillLevelMap(role: Role): ComputedRef<Record<number, number>> {
            return computed(() => chain(role.skills).keyBy("id").mapValues("level").value());
        },
        getSkillLevelMap(role: Role): ComputedRef<Record<number, number>> {
            if (skillLevelMapCache.has(role.id!)) {
                return skillLevelMapCache.get(role.id!)!;
            }
            const result = this._getSkillLevelMap(role);
            skillLevelMapCache.set(role.id!, result);
            return result;
        },
        _getBookMap(role: Role): ComputedRef<Record<number, Record<number, number>>> {
            return computed(() => {
                const books = countBy(role.inventory.map((item) => `${item.id}-${item.level}`));
                const bookMap: Record<number, Record<number, number>> = {};
                for (const [key, count] of Object.entries(books)) {
                    const [id, level] = key.split("-").map(Number);
                    if (!bookMap[id]) bookMap[id] = {};
                    bookMap[id][level] = (bookMap[id][level] || 0) + count;
                }
                return bookMap;
            });
        },
        getBookMap(role: Role): ComputedRef<Record<number, Record<number, number>>> {
            if (roleBookMapCache.has(role.id!)) {
                return roleBookMapCache.get(role.id!)!;
            }
            const result = this._getBookMap(role);
            roleBookMapCache.set(role.id!, result);
            return result;
        },
        _calcSpiritAndEndurance(role: Role): SpiritAndEnduranceCalcResult {
            let result: SpiritAndEnduranceCalcResult = {
                spirit: baseSpiritEndurance,
                endurance: baseSpiritEndurance,
                teach: Array.from({ length: MAX_SKILL_LEVEL + 1 }, () => []) as string[][],
                sameLevelCollectSpiritEndurance: 0,
                bossSpiritEndurance: {} as Record<
                    string,
                    {
                        spirit: number;
                        endurance: number;
                        collectLevel: number;
                        collectCount: number;
                        collectTotal: number;
                    }
                >,
            }; // 精耐初始值
            if (!role.skills?.length) return result;
            // 1. 新版“重数收集”成就：首次收集 3/10/20 本相同重数的招式
            const skillLevelCount = Array.from({ length: MAX_SKILL_LEVEL + 1 }, () => 0);
            for (const skill of role.skills) {
                if (noThreeLevelSpiritEnduranceSkills.has(skill.id)) continue;
                if (skill.level > skillLevelCount.length - 1) continue; // 超出范围的技能等级
                skillLevelCount[skill.level] += 1;
            }
            // 收集是包含关系：有 N 重技能也视为已收集 1..N 重各一本，
            // 因此每个重数按「该重数及以上的技能数」判断 3/10/20 本档位。
            let sameLevelCollectGain = 0;
            for (const [level, bonusByThreshold] of sameLevelCollectBonus.entries()) {
                const count = skillLevelCount.slice(level).reduce((total, value) => total + value, 0);
                for (const [index, threshold] of sameLevelCollectThresholds.entries()) {
                    if (count >= threshold) {
                        result.spirit += bonusByThreshold[index];
                        result.endurance += bonusByThreshold[index];
                        sameLevelCollectGain += bonusByThreshold[index];
                    }
                }
            }
            result.sameLevelCollectSpiritEndurance = sameLevelCollectGain;
            // 2. boss 全收集精耐
            const skillIdMap = this.getSkillLevelMap(role).value;
            for (const { name, coef } of bossList.value) {
                if (!coef) continue; // 没有精耐系数，跳过
                let bossSpirit = 0;
                let bossEndurance = 0;
                let highestTeachLevel = 0; // 可传功等级
                let collectLevel = 0; // 全收集等级
                // 取出属于该boss的计算精耐的技能
                const bossSkills = useGameStore().skills.filter(
                    (s) =>
                        s.belongBoss?.includes(name) &&
                        !noSpiritEnduranceSkills.has(s.id) &&
                        !noThreeLevelSpiritEnduranceSkills.has(s.id) &&
                        (s.gender === null || s.gender == role.gender)
                );
                if (bossSkills.length === 0) continue; // 没有技能，跳过
                const actualCoef = typeof coef[0] === "number" ? coef : role.gender === "female" ? coef[0] : coef[1];
                let enoughLevelSkill = [];
                for (const [level, levelCoef] of levelSpiritEnduranceCoef.entries()) {
                    // 如果所有技能都大于等于该等级，则增加精耐
                    enoughLevelSkill = bossSkills.filter((s) => (skillIdMap[s.id] || 0) >= level);
                    if (enoughLevelSkill.length === bossSkills.length) {
                        bossSpirit += levelCoef * actualCoef[0];
                        bossEndurance += levelCoef * actualCoef[1];
                        collectLevel = level; // 更新全收集等级
                        if (level > 3) {
                            // 3级以上可以传功，可传功等级为 全收集等级 - 2
                            highestTeachLevel = level - 2;
                        }
                    } else {
                        break;
                    }
                }
                result.bossSpiritEndurance[name] = {
                    spirit: bossSpirit,
                    endurance: bossEndurance,
                    collectCount: enoughLevelSkill.length, // 初始收集数为0
                    collectTotal: bossSkills.length, // 总收集数
                    collectLevel: collectLevel + 1, // 全收集等级
                };
                result.spirit += bossSpirit;
                result.endurance += bossEndurance;

                result.teach[highestTeachLevel].push(name);
            }
            // 3. 传功技能计算
            // 计算当前精耐可以传功的最大数值
            const effectiveValue = Math.max(result.spirit, result.endurance);
            for (const [level, requireValue] of teachSpritEnduranceRequire.entries()) {
                if (!requireValue) continue;
                if (effectiveValue < requireValue) {
                    // 如果精耐最大值小于当前等级的传功需求，该等级的boss移到上一级
                    if (level > 0) {
                        result.teach[level - 1].push(...result.teach[level]);
                        result.teach[level] = [];
                    }
                }
            }

            return result;
        },
        calcSpiritAndEndurance(role: Role) {
            if (spiritAndEnduranceCache.has(role.id!)) {
                return spiritAndEnduranceCache.get(role.id!)!;
            }
            const result = computed(() => this._calcSpiritAndEndurance(role));
            spiritAndEnduranceCache.set(role.id!, result);
            return result;
        },
    },
});
