import { useRoleStore } from "@/store/role";
import { getBrowseRoomCode } from "@/utils/browseMode";
import { createWebHistory, createRouter as _createRouter, RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
    { path: "/", redirect: "/home" },
    {
        name: "home",
        path: "/home",
        component: () => import("@/views/Home.vue"),
    },
    {
        name: "stat",
        path: "/stat",
        component: () => import("@/views/Stat.vue"),
    },
    {
        name: "stat-boss",
        path: "/stat/boss/:roleId?",
        component: () => import("@/views/StatBoss.vue"),
        beforeEnter(to, _, next) {
            const roleId = to.params.roleId;
            const roleStore = useRoleStore();
            if (roleId) {
                next();
            } else if (roleStore.roles.length === 0) {
                next({
                    name: "role",
                    query: {
                        action: "create",
                    },
                });
            } else {
                next();
            }
        },
    },
    {
        name: "map",
        path: "/map",
        component: () => import("@/views/Map.vue"),
    },
    {
        name: "planning",
        path: "/planning",
        component: () => import("@/views/Planning.vue"),
    },
    {
        name: "role",
        path: "/role",
        component: () => import("@/views/Role.vue"),
    },
    {
        name: "setting",
        path: "/setting",
        component: () => import("@/views/Setting.vue"),
    },
];

export const createRouter = () => {
    const router = _createRouter({
        history: createWebHistory(import.meta.env.BASE_URL),
        routes,
    });
    // 浏览窗口内切到其他页面（统计/首领/规划等）时也保留房间码，
    // 刷新页面仍然是同一个浏览窗口，而不是回到自己的账号。
    router.beforeEach((to) => {
        const room = getBrowseRoomCode();
        if (!room || to.query.browse === room) return true;
        return {
            path: to.path,
            query: { ...to.query, browse: room },
            hash: to.hash,
            replace: true,
        };
    });
    return router;
};
