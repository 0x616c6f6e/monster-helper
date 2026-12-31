<template>
    <div class="p-home">
        <section class="m-home-section m-home-current">
            <div class="u-eyebrow">当前版本</div>
            <h2 class="u-home-title">云端百战小助手</h2>
            <div class="m-home-links">
                <div class="m-home-link-row">
                    <span class="u-link-label">发布地址</span>
                    <n-button text type="primary" @click="openUrl('https://www.jx3box.com/tool/112439')">
                        jx3box.com/tool/112439
                    </n-button>
                </div>
                <div class="m-home-link-row">
                    <span class="u-link-label">仓库地址</span>
                    <n-button text type="primary" @click="openUrl('https://github.com/mizu77-dsh/monster-helper')">
                        github.com/mizu77-dsh/monster-helper
                    </n-button>
                </div>
            </div>
        </section>

        <section class="m-home-section m-home-original">
            <div class="u-eyebrow">原版信息</div>
            <h3 class="u-home-subtitle">百战小助手 · 原作者</h3>
            <n-text depth="3">以下为原版作者及原发布信息，仅作保留展示。</n-text>
            <div class="m-home-links">
                <div class="m-home-link-row">
                    <span class="u-link-label">原作者</span>
                    <n-text>秀秀不咕@梦江南</n-text>
                </div>
                <div class="m-home-link-row">
                    <span class="u-link-label">原发布地址</span>
                    <n-button text type="primary" @click="openUrl('https://www.jx3box.com/tool/101669')">
                        jx3box.com/tool/101669
                    </n-button>
                </div>
                <div class="m-home-link-row">
                    <span class="u-link-label">原仓库</span>
                    <n-button text type="primary" @click="openUrl('https://github.com/X3ZvaWQ/monster-helper')">
                        github.com/X3ZvaWQ/monster-helper
                    </n-button>
                </div>
                <div class="m-home-link-row">
                    <span class="u-link-label">联系方式</span>
                    <n-text>QQ 群：785995635</n-text>
                </div>
            </div>
            <blockquote class="m-home-quote">
                <n-text depth="3">一时间不知道写点啥，以后再说吧（广告位招租）</n-text>
                <n-text depth="3">剑三真好玩 魔盒真好用</n-text>
                <n-text depth="3">支持魔盒谢谢喵~</n-text>
            </blockquote>
        </section>
    </div>
</template>

<script setup lang="ts">
import { useCheckUpdate } from "@/utils/use/update";
import { useNotification } from "naive-ui";
import { useStateStore } from "@/store/state";
import { openUrl } from "@/utils/actions";

const notification = useNotification();
const { checkUpdate } = useCheckUpdate(notification);
const doCheckUpdate = () => {
    checkUpdate();
};

onMounted(() => {
    if (Date.now() - useStateStore().lastCheckUpdate < 1000 * 60 * 60 * 3) return;
    useStateStore().lastCheckUpdate = Date.now();
    doCheckUpdate();
});
</script>

<style lang="less" scoped>
.p-home {
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: min(760px, 100%);
    margin: 0 auto;
    padding: 8px 0 24px;

    .m-home-section {
        border: 1px solid var(--n-border-color);
        border-radius: 14px;
        background: var(--n-color);
        padding: 24px 26px;
    }

    .m-home-current {
        border-left: 6px solid var(--n-color-target, #18a058);
    }

    .m-home-original {
        background: transparent;
    }

    .u-eyebrow {
        display: inline-flex;
        align-items: center;
        height: 28px;
        padding: 0 10px;
        border-radius: 6px;
        background: var(--n-color-target, #18a058);
        color: #fff;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.08em;
    }

    .u-home-title {
        margin: 14px 0 16px;
        font-size: 28px;
        line-height: 1.25;
        font-weight: 800;
    }

    .u-home-subtitle {
        margin: 14px 0 8px;
        font-size: 21px;
        line-height: 1.3;
        font-weight: 700;
    }

    .m-home-links {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-top: 12px;
    }

    .m-home-link-row {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        min-height: 34px;
        line-height: 34px;
        font-size: 15px;
        min-width: 0;

        .u-link-label {
            flex: 0 0 78px;
            color: var(--n-text-color-3);
        }

        .n-button {
            height: auto;
            min-height: 34px;
            line-height: 34px;
            padding: 0;
            text-align: left;
            white-space: normal;
            word-break: break-all;
        }
    }

    .m-home-quote {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin-top: 14px;
        padding: 12px 14px;
        border-left: 3px solid var(--n-border-color);
        border-radius: 0 8px 8px 0;
        background: rgba(128, 128, 128, 0.06);
    }
}

@media (max-width: 768px) {
    .p-home {
        gap: 12px;
        padding: 0 0 12px;

        .m-home-section {
            padding: 16px;
            border-radius: 12px;
        }

        .u-home-title {
            font-size: 23px;
            margin: 12px 0 10px;
        }

        .u-home-subtitle {
            font-size: 19px;
        }

        .m-home-link-row {
            flex-direction: column;
            gap: 0;
            line-height: 1.5;
            margin-top: 8px;

            .u-link-label {
                flex: none;
                font-size: 12px;
            }

            .n-button {
                min-height: 30px;
                line-height: 1.45;
                max-width: 100%;
                justify-content: flex-start;
            }
        }
    }
}
</style>
