<template>
    <n-modal
        v-model:show="visible"
        preset="dialog"
        title="云端角色同步"
        :closable="true"
        :show-icon="false"
        style="width: min(620px, 94vw)"
        @negative-click="visible = false"
    >
        <n-flex vertical :size="12">
            <n-alert type="info">
                角色数据（含背包统计）和统计页的表格设置保存在私有 GitHub 数据仓库。输入同一个用户名，就能在其他设备读取并修改；只靠用户名匹配，不设密码，知道用户名的人都能查看和修改，请勿使用敏感信息。
            </n-alert>

            <n-text v-if="cloudSyncState.username" depth="2">
                当前云用户：<b>{{ cloudSyncState.username }}</b>
                <template v-if="cloudSyncState.saving"> · 正在保存…</template>
                <template v-else-if="cloudSyncState.loading"> · 正在同步…</template>
                <template v-else> · 修改会自动保存到云端</template>
            </n-text>

            <n-input
                v-model:value="nameInput"
                placeholder="输入云同步用户名"
                :maxlength="40"
                clearable
                :disabled="busy"
                @keyup.enter="onConnect"
            />

            <n-flex :size="8">
                <n-button
                    type="primary"
                    :loading="busy"
                    :disabled="!normalizedName"
                    @click="onConnect"
                >
                    读取 / 切换用户
                </n-button>
                <n-button
                    v-if="notFoundName && notFoundName === normalizedName"
                    type="warning"
                    :loading="busy"
                    @click="onCreate"
                >
                    用当前角色创建「{{ normalizedName }}」
                </n-button>
                <n-button v-if="cloudSyncState.username" quaternary :disabled="busy" @click="onDisconnect">
                    断开云同步
                </n-button>
            </n-flex>

            <n-alert v-if="notFoundName && notFoundName === normalizedName" type="warning">
                云端没有用户名「{{ notFoundName }}」。可以直接读取其他云用户，或者用当前本地角色创建这个用户名。
            </n-alert>
            <n-alert v-if="cloudSyncState.error" type="error" :title="cloudSyncState.error" />

            <n-text depth="3">
                切换云用户会先保存当前云用户的本地改动，再载入目标云用户的角色。当前用户名的角色信息会在每次修改后自动上传；上传前会先检查云端，若云端已被其他设备更新，会先同步最新云端内容并提醒，不会覆盖云端。
            </n-text>
        </n-flex>

        <template #action>
            <n-flex justify="end">
                <n-button @click="visible = false">关闭</n-button>
            </n-flex>
        </template>
    </n-modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useMessage } from "naive-ui";
import {
    cloudSyncState,
    connectCloudUser,
    createCloudUser,
    disconnectCloud,
} from "@/utils/cloudSync";

const message = useMessage();
const visible = ref(false);
const nameInput = ref("");
const notFoundName = ref("");
const busy = computed(() => cloudSyncState.loading || cloudSyncState.saving);
const normalizedName = computed(() => nameInput.value.trim());

watch(visible, (value) => {
    if (!value) return;
    nameInput.value = cloudSyncState.username;
    notFoundName.value = "";
});

const errorText = (fallback: string) => cloudSyncState.error || fallback;

const onConnect = async () => {
    const name = normalizedName.value;
    if (!name) return;
    notFoundName.value = "";
    const result = await connectCloudUser(name);
    if (!result.ok) {
        if (result.reason !== "busy") message.error(errorText("云同步失败"));
        return;
    }
    if (!result.found) {
        notFoundName.value = name;
        message.warning(`云端没有用户名「${name}」`);
        return;
    }
    message.success(`已读取云用户「${name}」的角色`);
    visible.value = false;
};

const onCreate = async () => {
    const name = normalizedName.value;
    if (!name) return;
    const result = await createCloudUser(name);
    if (!result.ok) {
        if (result.reason !== "busy") message.error(errorText("创建云用户失败"));
        return;
    }
    if (result.exists) {
        message.warning(`用户名「${name}」已存在，请点击“读取 / 切换用户”`);
        return;
    }
    message.success(`已用当前角色创建云用户「${name}」`);
    visible.value = false;
};

const onDisconnect = async () => {
    const ok = await disconnectCloud();
    if (!ok) {
        message.error(errorText("云同步保存失败，暂未断开"));
        return;
    }
    message.success("已断开云同步，本地角色仍保留");
    visible.value = false;
};

const open = () => {
    visible.value = true;
};

defineExpose({ open });
</script>
