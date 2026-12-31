<template>
    <n-config-provider :theme="currentTheme" :locale="zhCN" :inline-theme-disabled="true">
        <n-global-style />
        <n-message-provider>
            <n-notification-provider>
                <n-dialog-provider>
                    <main class="c-layout" :style="appThemeStyle">
                        <SideBar />
                        <div class="c-container">
                            <n-alert
                                v-if="browseState.active"
                                class="m-browse-banner"
                                :type="browseBannerType"
                                :title="`浏览模式 · 房间码「${browseState.roomCode}」`"
                            >
                                <n-flex vertical :size="6">
                                    <n-text v-if="browseState.loading">正在读取队友的云端快照…</n-text>
                                    <template v-else-if="browseState.loaded">
                                        <n-text>
                                            当前查看的是打开窗口时拉取的队友数据快照，
                                            <b>不会上传修改，也不会自动拉取该房间的后续更新</b>。本窗口的改动只在当前窗口临时生效，关闭后不保留。
                                        </n-text>
                                        <n-text depth="3">快照拉取于 {{ browseLoadedAtText }}；仍可浏览统计、首领、地图和规划。</n-text>
                                    </template>
                                    <n-text v-else-if="browseState.error">读取失败：{{ browseState.error }}</n-text>
                                    <n-flex>
                                        <n-button size="small" @click="exitBrowseMode">返回自己的账号</n-button>
                                    </n-flex>
                                </n-flex>
                            </n-alert>
                            <router-view></router-view>
                        </div>
                    </main>
                </n-dialog-provider>
            </n-notification-provider>
        </n-message-provider>
    </n-config-provider>
</template>

<script lang="ts" setup>
import SideBar from "./components/common/SideBar.vue";
import { useGameStore } from "@/store/game";
import { zhCN } from "naive-ui";
import { currentTheme } from "@/utils/theme";
import type { CSSProperties } from "vue";
import { browseState, exitBrowseMode } from "@/utils/browseMode";

const appThemeStyle = computed<CSSProperties>(() => ({
    "--m-scrollbar-color": currentTheme.value.common.scrollbarColor,
    "--m-scrollbar-color-hover": currentTheme.value.common.scrollbarColorHover,
} as CSSProperties));
const browseBannerType = computed(() =>
    browseState.error ? "error" : browseState.loaded ? "warning" : "info"
);
const browseLoadedAtText = computed(() =>
    browseState.loadedAt ? new Date(browseState.loadedAt).toLocaleString() : ""
);

onMounted(() => {
    const gameStore = useGameStore();
    gameStore.fetchSkills();
    gameStore.fetchBossList();
});
</script>

<style lang="less">
@import "./assets/style/common.less";
@import "./assets/style/app.less";
</style>
<style lang="less" scoped>
.c-layout {
    display: flex;
    height: 100vh;
    height: 100dvh;
    width: 100vw;
    overflow: hidden;
}
.c-container {
    padding: 30px;
    box-sizing: border-box;
    flex-grow: 1;
    min-width: 0;
    overflow-y: auto;
    .scrollbar();
    .m-browse-banner {
        margin-bottom: 16px;
    }
}

@media (max-width: 768px) {
    .c-layout {
        flex-direction: column;
        width: 100%;
    }

    .c-container {
        width: 100%;
        padding: 14px 12px calc(74px + env(safe-area-inset-bottom, 0px));
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-y: contain;

        .m-browse-banner {
            margin-bottom: 12px;
        }
    }
}
</style>
