<template>
    <n-modal
        v-model:show="visible"
        preset="dialog"
        title="浏览队友的房间"
        :closable="true"
        :show-icon="false"
        style="width: min(620px, 94vw)"
        @negative-click="visible = false"
    >
        <n-flex vertical :size="12">
            <n-alert type="info">
                输入队友给你的云房间码后，会在<b>新窗口</b>打开他的角色数据。浏览窗口使用独立副本，不会上传你的修改，也不会自动拉取该房间的后续更新；你自己账号的云同步仍在原窗口继续。
            </n-alert>

            <n-flex :wrap="false" :size="8">
                <n-input
                    v-model:value="roomInput"
                    placeholder="粘贴或输入队友的房间码"
                    :maxlength="40"
                    clearable
                    @keyup.enter="onOpen"
                />
                <n-button type="primary" :disabled="!normalizedName" @click="onOpen">在新窗口浏览</n-button>
            </n-flex>

            <n-alert v-if="error" type="warning" :title="error" />

            <n-flex v-if="recentRooms.length" vertical :size="8">
                <n-flex justify="space-between" align="center">
                    <n-text depth="2">最近浏览的房间码（点击可直接在新窗口打开）</n-text>
                    <n-button text size="tiny" @click="onClearRecent">清空记录</n-button>
                </n-flex>
                <n-flex wrap :size="8">
                    <n-button
                        v-for="room in recentRooms"
                        :key="room"
                        size="small"
                        round
                        secondary
                        type="info"
                        @click="onOpenRoom(room)"
                    >
                        {{ room }}
                    </n-button>
                </n-flex>
            </n-flex>

            <n-text depth="3">
                浏览窗口里可以正常查看和操作，但改动只保存在当前窗口的临时副本里，关闭后不保留。想重新拉取队友的最新数据，回到这里再新开一个浏览窗口即可。
            </n-text>
            <n-text depth="3">如果浏览器拦截了新窗口，请允许本站弹窗后再点一次。</n-text>
        </n-flex>

        <template #action>
            <n-flex justify="end">
                <n-button @click="visible = false">关闭</n-button>
            </n-flex>
        </template>
    </n-modal>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useMessage } from "naive-ui";
import {
    clearRecentBrowseRooms,
    normalizeBrowseRoom,
    openBrowseWindow,
    readRecentBrowseRooms,
    rememberRecentBrowseRoom,
} from "@/utils/browseMode";

const message = useMessage();
const visible = ref(false);
const roomInput = ref("");
const error = ref("");
const recentRooms = ref<string[]>([]);
const normalizedName = computed(() => normalizeBrowseRoom(roomInput.value));

const refreshRecent = () => {
    recentRooms.value = readRecentBrowseRooms();
};

watch(visible, (value) => {
    if (!value) return;
    roomInput.value = "";
    error.value = "";
    refreshRecent();
});

const openRoom = (raw: string) => {
    const room = normalizeBrowseRoom(raw);
    if (!room) return;
    error.value = "";
    if (!openBrowseWindow(room)) {
        error.value = "浏览器拦截了新窗口，请允许本站弹出窗口后再试一次。";
        return;
    }
    rememberRecentBrowseRoom(room);
    refreshRecent();
    message.success(`已在新窗口打开队友「${room}」的浏览副本`);
    visible.value = false;
};

const onOpen = () => openRoom(normalizedName.value);
const onOpenRoom = (room: string) => openRoom(room);
const onClearRecent = () => {
    clearRecentBrowseRooms();
    refreshRecent();
};
const open = () => {
    visible.value = true;
};

onMounted(() => window.addEventListener("focus", refreshRecent));
onBeforeUnmount(() => window.removeEventListener("focus", refreshRecent));

defineExpose({ open });
</script>

<style scoped lang="less">
</style>
