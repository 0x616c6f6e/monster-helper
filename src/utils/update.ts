import { getJx3boxPost } from "@/services/jx3box";
import { compare } from "semver";

export const getCurrentVersion = async () => {
    const pkg = await import("../../package.json");
    return pkg.version;
};

export const checkUpdate = async () => {
    const post = await getJx3boxPost(101669);
    if (!post || !post.post_content) throw new Error("更新检查失败：获取魔盒文章内容失败");
    // 使用 DOMParser 离线解析，避免触发外部 HTML 中的资源加载或脚本事件
    const doc = new DOMParser().parseFromString(post.post_content, "text/html");
    const changeLogDom = doc.querySelector(".change-logs");
    if (!changeLogDom) throw new Error("更新检查失败：文章中没有更新日志");
    const logDoms = changeLogDom.querySelectorAll("[data-version]");
    const logs = Array.from(logDoms)
        .map((node) => {
            const version = node.getAttribute("data-version")!;
            const content = (node.textContent || "").trim();
            return { version, content };
        })
        .filter((log) => log.version && log.content);
    const currentVersion = await getCurrentVersion();
    const isNewest = logs.every((log) => compare(currentVersion, log.version) >= 0);
    if (isNewest) return { isNewest };
    const newerLogs = logs.filter((log) => compare(currentVersion, log.version) < 0);
    return {
        isNewest,
        newestVersion: newerLogs[0].version,
        changeLogs: newerLogs,
    };
};
