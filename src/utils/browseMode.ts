import { reactive } from "vue";

/**
 * 浏览队友的独立窗口：
 * - 房间码从 URL 的 ?browse=... 进入；本窗口的 Pinia 状态只存 sessionStorage，
 *   不读写自己账号的 localStorage，也不会初始化云同步/自动读取。
 * - 队友快照只在窗口打开时（或刷新首次加载时）拉取一次，之后不会轮询。
 * - 最近几个房间码单独保存在本机 localStorage，两个窗口共享这份列表。
 */
export const BROWSE_QUERY_KEY = "browse";
export const BROWSE_ROOM_SESSION_KEY = "mh-browse:room";
export const BROWSE_META_SESSION_KEY = "mh-browse:meta";
export const BROWSE_STORE_PREFIX = "mh-browse:store:";
export const BROWSE_RECENT_KEY = "mh-browse-recent-rooms";
export const MAX_RECENT_BROWSE_ROOMS = 8;
export const MAX_BROWSE_ROOM_LENGTH = 40;

export const browseState = reactive({
    active: false,
    roomCode: "",
    loading: false,
    loaded: false,
    error: "",
    /** 本窗口拉取快照的时间（毫秒）。 */
    loadedAt: 0,
    /** 队友云端记录最后一次保存的时间（毫秒）。 */
    cloudUpdatedAt: 0,
});

export interface BrowseSnapshotMeta {
    room: string;
    loadedAt: number;
    cloudUpdatedAt: number;
}

export const normalizeBrowseRoom = (raw: string | null | undefined) =>
    String(raw ?? "").trim().slice(0, MAX_BROWSE_ROOM_LENGTH);

export const isBrowseMode = () => browseState.active;
export const getBrowseRoomCode = () => browseState.roomCode;

/** 清掉本窗口 sessionStorage 里的浏览快照（不影响 localStorage 里的自己账号数据）。 */
export const clearBrowseSnapshotStorage = () => {
    try {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
            const key = sessionStorage.key(i);
            if (key && (key.startsWith(BROWSE_STORE_PREFIX) || key === BROWSE_META_SESSION_KEY)) {
                sessionStorage.removeItem(key);
            }
        }
    } catch {
        // sessionStorage 不可用时，浏览数据只在内存里。
    }
    browseState.loaded = false;
    browseState.loading = false;
    browseState.error = "";
    browseState.loadedAt = 0;
    browseState.cloudUpdatedAt = 0;
};

const clearBrowseSessionMarker = () => {
    try {
        sessionStorage.removeItem(BROWSE_ROOM_SESSION_KEY);
        sessionStorage.removeItem(BROWSE_META_SESSION_KEY);
    } catch {
        // ignore
    }
};

/**
 * 在创建 Pinia 之前调用：先确定当前窗口是不是浏览窗口。
 * 新窗口 URL 带 ?browse=房间码；刷新/窗口内导航后房间码保留在 sessionStorage。
 */
export const setupBrowseModeFromLocation = (): boolean => {
    if (typeof window === "undefined") return false;
    let queryRoom: string | null = null;
    try {
        queryRoom = new URLSearchParams(window.location.search).get(BROWSE_QUERY_KEY);
    } catch {
        // ignore
    }
    let savedRoom = "";
    try {
        savedRoom = normalizeBrowseRoom(sessionStorage.getItem(BROWSE_ROOM_SESSION_KEY));
    } catch {
        // ignore
    }
    const room = normalizeBrowseRoom(queryRoom ?? savedRoom);
    if (!room) {
        browseState.active = false;
        browseState.roomCode = "";
        if (queryRoom !== null) clearBrowseSessionMarker();
        return false;
    }
    if (savedRoom && savedRoom !== room) clearBrowseSnapshotStorage();
    try {
        sessionStorage.setItem(BROWSE_ROOM_SESSION_KEY, room);
    } catch {
        // sessionStorage 不可用时仍可依靠当前内存状态浏览。
    }
    browseState.active = true;
    browseState.roomCode = room;
    return true;
};

export const readBrowseSnapshotMeta = (): BrowseSnapshotMeta | null => {
    try {
        const raw = sessionStorage.getItem(BROWSE_META_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<BrowseSnapshotMeta>;
        if (
            typeof parsed.room !== "string" ||
            typeof parsed.loadedAt !== "number" ||
            typeof parsed.cloudUpdatedAt !== "number"
        ) {
            return null;
        }
        return parsed as BrowseSnapshotMeta;
    } catch {
        return null;
    }
};

export const writeBrowseSnapshotMeta = (meta: BrowseSnapshotMeta) => {
    try {
        sessionStorage.setItem(BROWSE_META_SESSION_KEY, JSON.stringify(meta));
    } catch {
        // sessionStorage 不可用时刷新会重新拉取一次快照。
    }
};

export const readRecentBrowseRooms = (): string[] => {
    try {
        const parsed = JSON.parse(localStorage.getItem(BROWSE_RECENT_KEY) || "[]");
        if (!Array.isArray(parsed)) return [];
        const result: string[] = [];
        for (const item of parsed) {
            const room = normalizeBrowseRoom(typeof item === "string" ? item : "");
            if (room && !result.includes(room)) result.push(room);
            if (result.length >= MAX_RECENT_BROWSE_ROOMS) break;
        }
        return result;
    } catch {
        return [];
    }
};

const writeRecentBrowseRooms = (rooms: string[]) => {
    try {
        localStorage.setItem(BROWSE_RECENT_KEY, JSON.stringify(rooms.slice(0, MAX_RECENT_BROWSE_ROOMS)));
    } catch {
        // 记住房间码失败不影响浏览。
    }
};

export const rememberRecentBrowseRoom = (rawRoom: string) => {
    const room = normalizeBrowseRoom(rawRoom);
    if (!room) return;
    const next = [room, ...readRecentBrowseRooms().filter((item) => item !== room)].slice(
        0,
        MAX_RECENT_BROWSE_ROOMS
    );
    writeRecentBrowseRooms(next);
};

export const clearRecentBrowseRooms = () => {
    try {
        localStorage.removeItem(BROWSE_RECENT_KEY);
    } catch {
        // ignore
    }
};

export const getBrowseWindowUrl = (rawRoom: string) => {
    const room = normalizeBrowseRoom(rawRoom);
    const url = new URL(import.meta.env.BASE_URL || "/", window.location.origin);
    url.searchParams.set(BROWSE_QUERY_KEY, room);
    return url.toString();
};

/** 在新窗口打开队友房间；返回是否成功（浏览器拦截弹窗时返回 false）。 */
export const openBrowseWindow = (rawRoom: string): boolean => {
    const room = normalizeBrowseRoom(rawRoom);
    if (!room) return false;
    // 指定窗口特征，避免开成同一窗口的新标签页而让原窗口自己的在线同步被挂起。
    const width = Math.min(1320, Math.max(960, Math.floor((window.screen.availWidth || 1440) * 0.7)));
    const height = Math.min(960, Math.max(700, Math.floor((window.screen.availHeight || 900) * 0.85)));
    const opened = window.open(
        getBrowseWindowUrl(room),
        "_blank",
        `popup=yes,width=${width},height=${height}`
    );
    if (!opened) return false;
    try {
        opened.opener = null;
    } catch {
        // ignore
    }
    rememberRecentBrowseRoom(room);
    return true;
};

/** 从浏览窗口回到自己的正常页面（清掉当前窗口的浏览会话）。 */
export const exitBrowseMode = () => {
    try {
        sessionStorage.removeItem(BROWSE_ROOM_SESSION_KEY);
    } catch {
        // ignore
    }
    clearBrowseSnapshotStorage();
    browseState.active = false;
    browseState.roomCode = "";
    const url = new URL(import.meta.env.BASE_URL || "/", window.location.origin);
    window.location.replace(url.toString());
};
