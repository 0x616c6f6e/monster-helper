import { nanoid } from "nanoid";
import type { MonsterSkillBook } from "@/services/game";
import type { BagSkillBookRecord, MonsterSkillRecord } from "@/utils/monsterSkillsDb";
import { getSchoolIdByForceId } from "@/utils/game";
import { getDefaultCanTreat } from "@/utils/role";
import { parseShuyingPageLevelFromName } from "@/utils/shuyingPages";
import { getMonsterProgressCdValue } from "@/utils/mingyiProgress";

type LegacyRole = Role & { fengyingGuid?: string };

export const getRecordAccount = (record: MonsterSkillRecord) =>
    record.account || record.server || record.region || "未分区服";

export const getRecordGender = (record: MonsterSkillRecord): Gender => (record.sex === 1 ? "male" : "female");

const getStoredGuid = (role: Role) => role.guid || (role as LegacyRole).fengyingGuid || "";

export const findExistingRole = (roles: Role[], record: MonsterSkillRecord) => {
    if (record.guid) {
        const byGuid = roles.find((role) => getStoredGuid(role) === record.guid);
        if (byGuid) return byGuid;
    }
    // 迁移旧本地数据：旧版曾移除 GUID；这类角色首次再导入时按四项信息补回 GUID。
    // 已有 GUID 的角色只按 GUID 匹配，不会因为同名同区服被误更新。
    const account = getRecordAccount(record);
    const gender = getRecordGender(record);
    return roles.find(
        (role) =>
            !getStoredGuid(role) &&
            role.account === account &&
            role.server === record.server &&
            role.name === record.name &&
            role.gender === gender
    );
};

/** 把 bag_stat.v4.db 读到的招式要诀 / 通本 / 换将之印 / 殊影残页合并进百战记录。 */
export const attachBagBooksToRecords = (
    records: MonsterSkillRecord[],
    bagRows: Record<string, BagSkillBookRecord[]>,
    books: MonsterSkillBook[]
) => {
    const bookByName = new Map(books.map((book) => [book.itemName, book]));
    for (const record of records) {
        const inventory: SkillBook[] = [];
        let exchangeSealCount = 0;
        const shuyingPages: Record<number, number> = {};
        for (const row of bagRows[record.guid] || []) {
            if (row.name === "换将之印") {
                exchangeSealCount += row.count;
                continue;
            }
            if (row.name.startsWith("殊影残页·")) {
                const level = parseShuyingPageLevelFromName(row.name);
                if (level) shuyingPages[level] = (shuyingPages[level] || 0) + row.count;
                continue;
            }
            const book = bookByName.get(row.name);
            if (!book) continue;
            inventory.push({ id: book.skillId, level: book.level, count: row.count });
        }
        record.inventory = inventory;
        record.exchangeSealCount = exchangeSealCount;
        record.shuyingPages = shuyingPages;
    }
};

/** 按 GUID（无 GUID 的旧数据首次按四项信息）匹配已有角色并覆盖统计，否则新建角色。 */
export const importMonsterRecords = (
    roleStore: { roles: Role[]; blockedGuids?: string[] },
    records: MonsterSkillRecord[]
): { added: number; updated: number; skipped: number } => {
    let added = 0;
    let updated = 0;
    let skipped = 0;
    const blocked = new Set(roleStore.blockedGuids || []);
    for (const record of records) {
        if (record.guid && blocked.has(record.guid)) {
            skipped++;
            continue;
        }
        const skills = Object.entries(record.levels)
            .map(([id, level]) => ({ id: Number(id), level }))
            .filter((item) => Number.isFinite(item.id) && item.level > 0)
            .sort((a, b) => a.id - b.id);
        if (!record.name) continue;
        const schoolId = getSchoolIdByForceId(record.force);
        const account = getRecordAccount(record);
        const gender = getRecordGender(record);
        const exist = findExistingRole(roleStore.roles, record);
        if (exist) {
            exist.guid = record.guid;
            exist.name = record.name;
            exist.server = record.server;
            exist.skills = skills;
            if (record.inventory !== undefined) exist.inventory = record.inventory;
            if (record.exchangeSealCount !== undefined) exist.exchangeSealCount = record.exchangeSealCount;
            if (record.shuyingPages !== undefined) exist.shuyingPages = record.shuyingPages;
            if (record.monsterProgress === null) {
                delete exist.monsterProgress;
            } else if (record.monsterProgress !== undefined) {
                exist.monsterProgress = { ...record.monsterProgress };
                const cdValue = getMonsterProgressCdValue(exist.monsterProgress);
                if (cdValue !== null) exist.cd = cdValue;
            }
            if (schoolId) {
                const wasDefaultTreat = exist.canTreat === undefined || exist.canTreat === getDefaultCanTreat(exist.schoolId);
                exist.schoolId = schoolId;
                if (wasDefaultTreat) exist.canTreat = getDefaultCanTreat(schoolId);
            }
            exist.gender = gender;
            exist.account = account;
            exist.snapshotTime = record.time * 1000;
            exist.snapshotSource = "fengying";
            if (exist.canTreat === undefined) exist.canTreat = getDefaultCanTreat(exist.schoolId);
            updated++;
        } else {
            const progress = record.monsterProgress || undefined;
            const cdValue = progress ? getMonsterProgressCdValue(progress) : null;
            roleStore.roles.push({
                id: nanoid(),
                account,
                server: record.server,
                name: record.name,
                schoolId,
                gender,
                canTreat: getDefaultCanTreat(schoolId),
                skills,
                inventory: record.inventory ?? [],
                exchangeSealCount: record.exchangeSealCount ?? 0,
                shuyingPages: record.shuyingPages ?? {},
                remark: "",
                guid: record.guid,
                snapshotTime: record.time * 1000,
                snapshotSource: "fengying",
                monsterProgress: progress,
                ...(cdValue !== null ? { cd: cdValue } : {}),
            });
            added++;
        }
    }
    return { added, updated, skipped };
};
