export const url = {
    cms: "https://cms.jx3box.com",
    // GitHub Pages 是纯静态托管，node.jx3box.com 不允许 github.io 跨域。
    // 改为读取构建时下载到 public/data 的同源快照（由 Pages workflow 刷新）。
    node: `${import.meta.env.BASE_URL}data`,
};
