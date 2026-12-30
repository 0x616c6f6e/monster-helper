import type { Pinia } from "pinia";
import { cloneDeep } from "lodash";
import { useRoleStore } from "@/store/role";
import { migrateLegacyStatBackgrounds, useSettingStore } from "@/store/setting";
import {
    browseState,
    isBrowseMode,
    readBrowseSnapshotMeta,
    rememberRecentBrowseRoom,
    writeBrowseSnapshotMeta,
} from "@/utils/browseMode";
import { fetchCloudSnapshotForBrowse } from "@/utils/cloudSync";

/**
 * 浏览窗口启动时只拉取一次队友快照，写入本窗口的内存/sessionStorage。
 * 不初始化 `initCloudSync`，所以没有轮询，也没有任何上传入口。
 */
export const initBrowseViewer = async (pinia: Pinia): Promise<void> => {
    if (!isBrowseMode()) return;
    const roleStore = useRoleStore(pinia);
    const settingStore = useSettingStore(pinia);
    const room = browseState.roomCode;

    // 同一个浏览窗口刷新：直接复用 sessionStorage 里的快照，不再拉队友云端。
    const meta = readBrowseSnapshotMeta();
    if (meta && meta.room === room) {
        browseState.loaded = true;
        browseState.loading = false;
        browseState.error = "";
        browseState.loadedAt = meta.loadedAt;
        browseState.cloudUpdatedAt = meta.cloudUpdatedAt;
        return;
    }

    browseState.loading = true;
    browseState.loaded = false;
    browseState.error = "";
    try {
        const result = await fetchCloudSnapshotForBrowse(room);
        if (!result.ok) {
            browseState.error = result.error || "读取队友的房间失败";
            return;
        }
        if (!result.found) {
            browseState.error = `没有找到房间码「${room}」，请确认队友给你的用户名是否正确`;
            return;
        }

        const snapshot = result.data;
        roleStore.roles = cloneDeep(snapshot.roles || []);
        roleStore.clearCalcCaches();
        roleStore.accountOrder = [...(snapshot.accountOrder || [])];
        roleStore.blockedGuids = [...(snapshot.blockedGuids || [])];
        if (snapshot.table) {
            if (snapshot.table.stat) settingStore.stat = cloneDeep(snapshot.table.stat);
            if (Array.isArray(snapshot.table.statProfiles)) {
                settingStore.statProfiles = cloneDeep(snapshot.table.statProfiles);
            }
            if (typeof snapshot.table.activeStatProfileKey === "string") {
                settingStore.activeStatProfileKey = snapshot.table.activeStatProfileKey;
            }
            migrateLegacyStatBackgrounds(settingStore);
        }

        const loadedAt = Date.now();
        browseState.loaded = true;
        browseState.loadedAt = loadedAt;
        browseState.cloudUpdatedAt = result.updatedAt;
        writeBrowseSnapshotMeta({ room, loadedAt, cloudUpdatedAt: result.updatedAt });
        rememberRecentBrowseRoom(room);
    } catch (error) {
        browseState.error = error instanceof Error ? error.message : String(error);
    } finally {
        browseState.loading = false;
    }
};
