<template>
    <n-modal
        v-model:show="visible"
        preset="dialog"
        title="从游戏目录导入百战数据"
        :closable="true"
        :show-icon="false"
        style="width: min(860px, 94vw)"
        @negative-click="visible = false"
    >
        <n-flex vertical :size="12">
            <n-alert type="info">
                <n-text>
                    选择 <b>SeasunGame</b> 文件夹，网页会读取
                    <n-text code>Game\JX3\bin\zhcn_hd\interface\lm#data\!all-users@zhcn_hd\userdata\monster_skills.db</n-text>
                    以及
                    <n-text code>Game\JX3\bin\zhcn_hd\interface\my#data\!all-users@zhcn_hd\userdata\role_statistics\bag_stat.v4.db</n-text>
                    ，自动统计角色、技能等级、精耐，以及背包中的百战招式要诀和「百战招式要诀通本·详解」数量。
                </n-text>
            </n-alert>

            <n-flex align="center" :size="8">
                <n-button type="primary" :loading="loading" @click="onPickDirectory">
                    选择 SeasunGame 文件夹
                </n-button>
                <n-button text type="primary" :disabled="loading" @click="fileInput?.click()">
                    直接选择 monster_skills.db 文件
                </n-button>
                <input
                    ref="fileInput"
                    class="u-hidden-file"
                    type="file"
                    accept=".db"
                    @change="onSelectDbFile"
                />
            </n-flex>
            <n-text v-if="!supportsDirectoryPicker" depth="3">
                当前浏览器不支持文件夹选择（需要桌面版 Chrome / Edge），可以点右边“直接选择 monster_skills.db 文件”。
            </n-text>

            <n-alert v-if="error" type="error" :title="error" />
            <n-alert v-if="bagError" type="warning" :title="`背包统计读取失败：${bagError}`" />
            <n-text v-if="loadedFrom" depth="3">已读取：{{ loadedFrom }}</n-text>

            <template v-if="records.length">
                <n-text>读取到 {{ records.length }} 个角色，选择要导入的角色：</n-text>
                <div class="u-record-list">
                    <div v-for="record in records" :key="record.guid" class="u-record-row">
                        <n-checkbox v-model:checked="selected[record.guid]" />
                        <div class="u-record-main">
                            <div class="u-record-name">{{ record.name || "(未命名)" }}</div>
                            <div class="u-record-meta">
                                {{ record.region }}/{{ record.server }} · 账号 {{ record.account || "未匹配" }} ·
                                门派 {{ getSchoolNameByForceId(record.force) }} ·
                                技能 {{ Object.keys(record.levels).length }} 个
                            </div>
                            <div class="u-record-meta">
                                数据时间：{{ formatMonsterSnapshotTime(record.time) }}
                                <n-tag v-if="existingRole(record)" size="small" type="warning" round>已有角色：覆盖更新统计</n-tag>
                                <n-tag v-else size="small" type="success" round>新角色</n-tag>
                            </div>
                            <div v-if="record.inventory !== undefined" class="u-record-meta">
                                背包：{{ inventoryBookCount(record.inventory) }} 本招式要诀 / 通本
                                <template v-if="record.exchangeSealCount !== undefined">
                                    · 换将之印 {{ record.exchangeSealCount }} 个
                                </template>
                            </div>
                        </div>
                    </div>
                </div>
                <n-text depth="3">
                    账号名从 userdata\<账号>\<区服>\<服务器>\<角色名>\ 自动反查；匹配不到时先按区服归组，
                    可在角色页拖动角色到对应账号。
                </n-text>
                <n-text depth="3">
                    角色身份按游戏 GUID 识别：同 GUID 覆盖更新（改名、转服、转账号后仍认同一角色），不同 GUID 新建角色。
                </n-text>
                <n-text depth="3">
                    精耐不手填：导入只写技能等级，角色页会按新赛季 13 重系数自动算出精神/耐力。
                </n-text>
            </template>
        </n-flex>

        <template #action>
            <n-flex justify="end" :size="8">
                <n-button @click="visible = false">取消</n-button>
                <n-button type="primary" :disabled="!selectedRecords.length || loading" @click="onImport">
                    导入选中的 {{ selectedRecords.length }} 个角色
                </n-button>
            </n-flex>
        </template>
    </n-modal>
</template>

<script setup lang="ts">
import { useMessage } from "naive-ui";
import { useRoleStore } from "@/store/role";
import { useGameStore } from "@/store/game";
import {
    formatMonsterSnapshotTime,
    parseBagStatisticsDatabase,
    parseMonsterSkillsDatabase,
    readAccountRoleMapFromSeasunDirectory,
    readBagStatisticsFileFromDirectory,
    readMonsterSkillsFileFromDirectory,
    type BagSkillBookRecord,
    type MonsterSkillRecord,
} from "@/utils/monsterSkillsDb";
import { getSchoolIdByForceId, getSchoolNameByForceId } from "@/utils/game";
import { getDefaultCanTreat } from "@/utils/role";
import { nanoid } from "nanoid";

const message = useMessage();
const roleStore = useRoleStore();
const gameStore = useGameStore();

const visible = ref(false);
const loading = ref(false);
const error = ref("");
const bagError = ref("");
const loadedFrom = ref("");
const records = ref<MonsterSkillRecord[]>([]);
const selected = ref<Record<string, boolean>>({});
const fileInput = ref<HTMLInputElement | null>(null);

const supportsDirectoryPicker = typeof (window as any).showDirectoryPicker === "function";

const selectedRecords = computed(() => records.value.filter((record) => selected.value[record.guid]));

const getRecordAccount = (record: MonsterSkillRecord) =>
    record.account || record.server || record.region || "未分区服";
const getRecordGender = (record: MonsterSkillRecord): Gender => (record.sex === 1 ? "male" : "female");
const getStoredGuid = (role: Role) => role.guid || (role as LegacyRole).fengyingGuid || "";
type LegacyRole = Role & { fengyingGuid?: string };
const existingRole = (record: MonsterSkillRecord) => {
    if (record.guid) {
        const byGuid = roleStore.roles.find((role) => getStoredGuid(role) === record.guid);
        if (byGuid) return byGuid;
    }
    // 迁移旧本地数据：旧版曾移除 GUID；这类角色首次再导入时按四项信息补回 GUID。
    // 已有 GUID 的角色只按 GUID 匹配，不会因为同名同区服被误更新。
    const account = getRecordAccount(record);
    const gender = getRecordGender(record);
    return roleStore.roles.find(
        (role) =>
            !getStoredGuid(role) &&
            role.account === account &&
            role.server === record.server &&
            role.name === record.name &&
            role.gender === gender
    );
};

const reset = () => {
    error.value = "";
    bagError.value = "";
    loadedFrom.value = "";
    records.value = [];
    selected.value = {};
};

const inventoryBookCount = (inventory?: SkillBook[]) =>
    (inventory || []).reduce((total, book) => total + (book.count ?? 1), 0);

const attachBagBooks = (bagRows: Record<string, BagSkillBookRecord[]>) => {
    const bookByName = new Map(gameStore.books.map((book) => [book.itemName, book]));
    for (const record of records.value) {
        const inventory: SkillBook[] = [];
        let exchangeSealCount = 0;
        for (const row of bagRows[record.guid] || []) {
            if (row.name === "换将之印") {
                exchangeSealCount += row.count;
                continue;
            }
            const book = bookByName.get(row.name);
            if (!book) continue;
            inventory.push({ id: book.skillId, level: book.level, count: row.count });
        }
        record.inventory = inventory;
        record.exchangeSealCount = exchangeSealCount;
    }
};

const loadFile = async (file: File, source: string) => {
    loading.value = true;
    error.value = "";
    try {
        const buffer = await file.arrayBuffer();
        const parsed = await parseMonsterSkillsDatabase(buffer);
        if (!parsed.length) {
            throw new Error("monster_skills.db 里没有角色记录");
        }
        records.value = parsed.sort((a, b) => b.time - a.time);
        selected.value = Object.fromEntries(parsed.map((record) => [record.guid, true]));
        loadedFrom.value = source;
    } catch (e: any) {
        records.value = [];
        error.value = e?.message || String(e);
    } finally {
        loading.value = false;
    }
};

const onPickDirectory = async () => {
    if (!supportsDirectoryPicker) {
        error.value = "当前浏览器不支持选择文件夹，请使用桌面版 Chrome / Edge，或直接选择 monster_skills.db 文件";
        return;
    }
    reset();
    loading.value = true;
    try {
        const root = await (window as any).showDirectoryPicker({ id: "seasun-game", mode: "read" });
        const file = await readMonsterSkillsFileFromDirectory(root);
        let accountMap: Record<string, string[]> = {};
        try {
            accountMap = await readAccountRoleMapFromSeasunDirectory(root);
        } catch {
            // userdata 缺失时退回按区服分组
        }
        await loadFile(file, `SeasunGame 目录 · ${file.name}`);
        for (const record of records.value) {
            const accounts = accountMap[`${record.server}\u0000${record.name}`];
            if (accounts && accounts.length === 1) record.account = accounts[0];
        }
        if (records.value.length) {
            loading.value = true;
            try {
                await gameStore.fetchSkills();
                const bagFile = await readBagStatisticsFileFromDirectory(root);
                const bagRows = await parseBagStatisticsDatabase(await bagFile.arrayBuffer());
                attachBagBooks(bagRows);
            } catch (e: any) {
                bagError.value = e?.message || String(e);
            } finally {
                loading.value = false;
            }
        }
    } catch (e: any) {
        if (e?.name !== "AbortError") {
            error.value = e?.message || String(e);
        }
        loading.value = false;
    }
};

const onSelectDbFile = (event: Event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    reset();
    if (file) void loadFile(file, file.name);
    (event.target as HTMLInputElement).value = "";
};

const onImport = () => {
    let added = 0;
    let updated = 0;
    for (const record of selectedRecords.value) {
        const skills = Object.entries(record.levels)
            .map(([id, level]) => ({ id: Number(id), level }))
            .filter((item) => Number.isFinite(item.id) && item.level > 0)
            .sort((a, b) => a.id - b.id);
        if (!record.name) continue;
        const schoolId = getSchoolIdByForceId(record.force);
        const account = getRecordAccount(record);
        const gender = getRecordGender(record);
        const exist = existingRole(record);
        if (exist) {
            exist.guid = record.guid;
            exist.name = record.name;
            exist.server = record.server;
            exist.skills = skills;
            if (record.inventory !== undefined) exist.inventory = record.inventory;
            if (record.exchangeSealCount !== undefined) exist.exchangeSealCount = record.exchangeSealCount;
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
                remark: "",
                guid: record.guid,
                snapshotTime: record.time * 1000,
                snapshotSource: "fengying",
            });
            added++;
        }
    }
    message.success(`导入完成：新增 ${added} 个角色，更新 ${updated} 个角色的技能`);
    visible.value = false;
};

const open = () => {
    reset();
    visible.value = true;
};

defineExpose({ open });
</script>

<style scoped lang="less">
.u-hidden-file {
    display: none;
}
.u-record-list {
    max-height: 360px;
    overflow-y: auto;
}
.u-record-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px solid var(--divider-color);
}
.u-record-main {
    flex: 1;
    min-width: 0;
}
.u-record-name {
    font-weight: 600;
}
.u-record-meta {
    color: var(--text-color-3);
    font-size: 12px;
    line-height: 20px;
}
</style>
