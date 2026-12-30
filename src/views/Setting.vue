<template>
    <div class="p-setting">
        <n-flex :size="10" vertical>
            <n-h6 prefix="bar">数据存储</n-h6>
            <n-alert title="注意" type="info">
                <n-text>
                    角色页提供「云同步」：输入同一个用户名即可在其他设备读取并修改该用户的云端角色，不设密码（知道用户名的人都能访问）。
                    不使用云同步时，数据仍保存在本机 localStorage；换设备也可以在这里导出 / 导入个人数据。
                </n-text>
                <br />
                <n-text>
                    云同步保存角色数据、背包统计和统计页表格设置（在私有 GitHub 数据仓库）；其他设置仍保存在本机 localStorage，清空浏览器缓存或使用隐私模式时会丢失。
                </n-text>
            </n-alert>
            <n-flex>
                <n-button type="info" @click="exportDialog?.open()">导出数据</n-button>
                <n-button type="primary" @click="importDialog?.open()">导入数据</n-button>
                <n-popconfirm @positive-click="onResetSetting">
                    <template #trigger>
                        <n-button secondary type="warning"> 重置设置 </n-button>
                    </template>
                    <n-text> 该操作会重置你所有的配置（目前主要是统计表格列配置，不包括角色数据） </n-text>
                </n-popconfirm>
                <n-popconfirm @positive-click="onResetGameData">
                    <template #trigger>
                        <n-button secondary type="warning"> 清理游戏数据 </n-button>
                    </template>
                    <n-text>
                        该操作会清空游戏数据（百战总共有哪些技能这些），不会影响其他设置。<br />
                        如果游戏更新了新技能但是软件没显示可以尝试清空重新加载~<br />
                        默认情况下这些数据会6小时更新一次。
                    </n-text>
                </n-popconfirm>
            </n-flex>
            <n-h6 prefix="bar">别名配置</n-h6>
            <n-alert title="占位" type="info">
                <n-text>
                    大伙平时还是习惯称呼boss和技能的别名，比如“黑煞落贪狼”一般都直接叫“黑”或者“黑煞”更多。
                </n-text>
                <br />
                <n-text>
                    俺寻思提供一个配置别名的地方，配置一次别的地方默认就显示别名可能会更符合习惯一点。更短的名字也可以显示出更多东西
                </n-text>
                <br />
                <n-text> 但是这个功能没什么动力写，到时候再说吧~ </n-text>
            </n-alert>
            <n-flex>
                <n-button type="info" @click="message.info('还没做哦~')">首领别名配置</n-button>
                <n-button type="info" @click="message.info('还没做哦~')">技能别名配置</n-button>
            </n-flex>
            <n-h6 prefix="bar">当前版本: v{{ version }}</n-h6>
            <n-alert title="提示" type="info">
                <n-text> 实际上首页每3小时都会自动检查一次更新~ </n-text>
            </n-alert>
            <n-flex>
                <n-button type="info" @click="doCheckUpdate">检查更新</n-button>
            </n-flex>
        </n-flex>
    </div>
    <export-dialog ref="exportDialog"></export-dialog>
    <import-dialog ref="importDialog"></import-dialog>
</template>

<script setup lang="ts">
import { useMessage } from "naive-ui";
import ExportDialog from "@/components/setting/ExportDialog.vue";
import ImportDialog from "@/components/setting/ImportDialog.vue";
import { useSettingStore } from "@/store/setting";
import { version } from "../../package.json";
import { useCheckUpdate } from "@/utils/use/update";
import { useGameStore } from "@/store/game";
import { useRoute, useRouter } from "vue-router";
import { isBrowseMode } from "@/utils/browseMode";

const route = useRoute();
const router = useRouter();

const message = useMessage();
const exportDialog = ref<InstanceType<typeof ExportDialog> | null>(null);
const importDialog = ref<InstanceType<typeof ImportDialog> | null>(null);

const onResetSetting = () => {
    useSettingStore().$reset();
};
const onResetGameData = () => {
    useGameStore().$reset();
    if (!isBrowseMode()) localStorage.removeItem("game");
    location.reload();
};

const notification = useNotification();
const { checkUpdate } = useCheckUpdate(notification);
const doCheckUpdate = () => {
    checkUpdate();
};

watch(
    () => route.query,
    () => {
        if (route.query.action === "import") {
            nextTick(() => {
                importDialog.value?.open();
            });
            // 清除 query 参数
            router.replace({ query: { ...route.query, action: undefined } });
        }
    },
    { immediate: true }
);
</script>

<style lang="less" scoped></style>
