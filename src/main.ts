import { createApp } from "vue";
import App from "./App.vue";
import "tailwindcss/index.css";
import { createRouter } from "./router";
import { createPinia } from 'pinia'
import storage from "./store/plugins/storage.ts";
import { nanoid } from "nanoid";
import { useRoleStore } from "./store/role";
import {
    migrateLegacyStatBackgrounds,
    migrateLegacyStatBossFloorLimits,
    pruneInactiveShuyingPageColumns,
    useSettingStore,
} from "./store/setting";
import { initCloudSync } from "./utils/cloudSync";
import { initAutoImport } from "./utils/autoImport";
import { ensureShuyingPages, shuyingPagesState } from "./utils/shuyingPages";
import { browseState, setupBrowseModeFromLocation } from "./utils/browseMode";
import { initBrowseViewer } from "./utils/browseViewer";

const browsing = setupBrowseModeFromLocation();
if (browsing) document.title = `浏览 ${browseState.roomCode} · 百战小助手`;
const app = createApp(App);

const router = createRouter();
app.use(router);

const pinia = createPinia()
pinia.use(storage);
app.use(pinia);

// 旧版导入曾把懒人数据库的 GUID 直接当作站内角色 id，并额外保存 fengyingGuid。
// 角色身份统一保存到 guid；站内 id 改成随机值，并同步更新设置里引用的角色 id。
const roleStore = useRoleStore(pinia);
const settingStore = useSettingStore(pinia);
const remappedRoleIds = new Map<string, string>();
type LegacyRole = Role & { fengyingGuid?: string };
for (const role of roleStore.roles) {
    const legacyRole = role as LegacyRole;
    const legacyGuid = legacyRole.fengyingGuid;
    const looksLikeLegacyGuid = Boolean(role.id && /^\d{15,}$/.test(role.id));
    if (!role.guid) {
        if (legacyGuid) role.guid = legacyGuid;
        else if (looksLikeLegacyGuid) role.guid = role.id;
    }
    if (role.id && (legacyGuid === role.id || (!legacyGuid && looksLikeLegacyGuid))) {
        const nextId = nanoid();
        remappedRoleIds.set(role.id, nextId);
        role.id = nextId;
    }
    if (legacyGuid !== undefined) delete legacyRole.fengyingGuid;
}
if (remappedRoleIds.size) {
    const remapIds = (ids?: string[]) => (ids || []).map((id) => remappedRoleIds.get(id) || id);
    settingStore.stat.selectRoles = remapIds(settingStore.stat.selectRoles);
    for (const profile of settingStore.statProfiles || []) {
        profile.stat.selectRoles = remapIds(profile.stat.selectRoles);
    }
    settingStore.planning.requiredRoleIds = remapIds(settingStore.planning.requiredRoleIds);
    settingStore.planning.excludedRoleIds = remapIds(settingStore.planning.excludedRoleIds);
}

// 新赛季上限 13 重：旧的 10/9 重默认染色迁移到 13/12 重。
migrateLegacyStatBackgrounds(settingStore);
migrateLegacyStatBossFloorLimits(settingStore);

if (browsing) {
    void initBrowseViewer(pinia);
} else {
    initCloudSync(pinia);
    initAutoImport(pinia);
}
void ensureShuyingPages().then(() => {
    if (!shuyingPagesState.error) {
        pruneInactiveShuyingPageColumns(
            settingStore,
            shuyingPagesState.activePages.map((page) => page.level)
        );
    }
});

app.mount("#app");
