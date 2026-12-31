<template>
    <div class="c-sidebar" :style="sidebarStyle">
        <div class="flex justify-center pt-[16px]">
            <n-button text @click="toggleSidebarExpand">
                <template #icon>
                    <i-ri:expand-right-line v-if="!isExpand"></i-ri:expand-right-line>
                    <i-ri:expand-left-line v-else></i-ri:expand-left-line>
                </template>
            </n-button>
        </div>
        <n-menu
            class="c-sidebar-menu"
            :value="menuValue"
            :options="items"
            :collapsed="!isExpand"
            :collapsed-width="64"
        ></n-menu>
        <div class="c-sidebar-footer">
            <span>广告位招租</span>
            <n-button @click="onToggleTheme" text>
                <template #icon>
                    <i-material-symbols:mode-night v-if="useSettingStore().theme == 'dark'" />
                    <i-iconamoon:mode-light v-if="useSettingStore().theme == 'light'" />
                    <i-grommet-icons:system v-if="useSettingStore().theme == 'os'" />
                </template>
                {{ useSettingStore().theme == "dark" ? "深色" : useSettingStore().theme == "light" ? "浅色" : "系统" }}
            </n-button>
        </div>
    </div>
    <nav class="c-mobile-nav" :style="mobileNavStyle" aria-label="主导航">
        <RouterLink
            v-for="item in mobileItems"
            :key="item.key"
            :to="item.to"
            class="u-mobile-nav-item"
            :class="{ 'is-active': menuValue === item.key }"
        >
            <component :is="item.icon" class="u-mobile-nav-icon" />
            <span>{{ item.label }}</span>
        </RouterLink>
    </nav>
</template>
<script lang="ts" setup>
import { useSettingStore } from "@/store/setting";
import { RouterLink } from "vue-router";
import { useThemeVars } from "naive-ui";

// 导航逻辑
const items = reactive([
    {
        label: () => h(RouterLink, { to: "/home" }, () => "首页"),
        key: "home",
        icon: () => h(resolveComponent("i-material-symbols:home-outline-rounded")),
    },
    {
        label: () => h(RouterLink, { to: "/stat" }, () => "统计"),
        key: "stat",
        icon: () => h(resolveComponent("i-material-symbols:table-outline")),
    },
    {
        label: () => h(RouterLink, { to: "/stat/boss" }, () => "首领"),
        key: "stat-boss",
        icon: () => h(resolveComponent("i-game-icons:fish-monster")),
    },
    {
        label: () => h(RouterLink, { to: "/map" }, () => "地图"),
        key: "map",
        icon: () => h(resolveComponent("i-material-symbols:map-outline")),
    },
    {
        label: () => h(RouterLink, { to: "/planning" }, () => "规划"),
        key: "planning",
        icon: () => h(resolveComponent("i-material-symbols:route")),
    },
    {
        label: () => h(RouterLink, { to: "/role" }, () => "角色"),
        key: "role",
        icon: () => h(resolveComponent("i-bx:game")),
    },
    {
        label: () => h(RouterLink, { to: "/setting" }, () => "设置"),
        key: "setting",
        icon: () => h(resolveComponent("i-material-symbols:settings-outline-rounded")),
    },
]);

const route = useRoute();
const menuValue = computed(() => {
    const menuName = route.meta?.menu || route.name;
    return menuName as string;
});
const mobileItems = [
    { key: "home", label: "首页", to: "/home", icon: resolveComponent("i-material-symbols:home-outline-rounded") },
    { key: "stat", label: "统计", to: "/stat", icon: resolveComponent("i-material-symbols:table-outline") },
    { key: "stat-boss", label: "首领", to: "/stat/boss", icon: resolveComponent("i-game-icons:fish-monster") },
    { key: "map", label: "地图", to: "/map", icon: resolveComponent("i-material-symbols:map-outline") },
    { key: "planning", label: "规划", to: "/planning", icon: resolveComponent("i-material-symbols:route") },
    { key: "role", label: "角色", to: "/role", icon: resolveComponent("i-bx:game") },
    { key: "setting", label: "设置", to: "/setting", icon: resolveComponent("i-material-symbols:settings-outline-rounded") },
];
const themeVars = useThemeVars();
const mobileNavStyle = computed(() => ({
    backgroundColor: themeVars.value.cardColor,
    borderTopColor: themeVars.value.dividerColor,
    "--m-mobile-text": themeVars.value.textColor2,
    "--m-mobile-active": themeVars.value.primaryColor,
}));

// 伸缩逻辑
const isExpand = computed(() => useSettingStore().menu.collapsed === false);
const toggleSidebarExpand = () => {
    useSettingStore().menu.collapsed = !useSettingStore().menu.collapsed;
};
const sidebarStyle = computed(() => {
    return isExpand.value ? { width: "240px" } : { width: "64px" };
});

// 主题切换逻辑
const onToggleTheme = () => {
    const alternativeThemes = ["dark", "light", "os"] as const;
    const currentTheme = useSettingStore().theme || "dark";
    const currentIndex = alternativeThemes.indexOf(currentTheme);
    const nextIndex = (currentIndex + 1) % alternativeThemes.length;
    useSettingStore().theme = alternativeThemes[nextIndex];
};
</script>

<style lang="less" scoped>
.c-sidebar {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: 16px;
    border-right: 1px solid #e8e8e8;
    width: 240px;

    .c-sidebar-footer {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        color: #999;
        padding: 10px;
    }

    .c-sidebar-menu {
        border: none;
        flex-grow: 1;
    }
}

.c-mobile-nav {
    display: none;
}

@media (max-width: 768px) {
    .c-sidebar {
        display: none !important;
    }

    .c-mobile-nav {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 1000;
        display: flex;
        align-items: stretch;
        min-height: 58px;
        padding-bottom: env(safe-area-inset-bottom, 0px);
        border-top: 1px solid var(--n-divider-color);
        box-shadow: 0 -4px 18px rgba(0, 0, 0, 0.14);
    }

    .u-mobile-nav-item {
        position: relative;
        flex: 1 1 0;
        min-width: 0;
        min-height: 58px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        color: var(--m-mobile-text);
        font-size: 11px;
        line-height: 1.15;
        text-decoration: none;
        -webkit-tap-highlight-color: transparent;

        .u-mobile-nav-icon {
            width: 22px;
            height: 22px;
            flex: none;
        }

        &.is-active {
            color: var(--m-mobile-active);
            font-weight: 700;
        }

        &.is-active::before {
            content: "";
            position: absolute;
            top: 0;
            left: 28%;
            right: 28%;
            height: 3px;
            border-radius: 0 0 3px 3px;
            background: var(--m-mobile-active);
        }
    }
}
</style>
