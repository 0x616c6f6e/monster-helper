import schoolMap from "@jx3box/jx3box-data/data/xf/schoolid.json";
import forceMap from "@jx3box/jx3box-data/data/xf/forceid.json";

const schoolIdByName = new Map(Object.entries(schoolMap).map(([id, name]) => [name, id as SchoolIds]));

export const getSchoolName = (id: SchoolIds): string => {
    return schoolMap[id] || "未知";
};

/**
 * 百战/角色统计数据库里的 force 是 force_id，不是 school_id。
 * 例如 force_id 1 = 少林、10 = 明教，而 school_id 1 = 天策、8 = 明教。
 */
export const getSchoolIdByForceId = (forceId?: number | null): SchoolIds | null => {
    if (!forceId) return null;
    const name = (forceMap as Record<string, string>)[String(forceId)];
    return (name && schoolIdByName.get(name)) || null;
};

export const getSchoolNameByForceId = (forceId?: number | null): string => {
    return getSchoolName(getSchoolIdByForceId(forceId) || ("0" as SchoolIds));
};

export const schoolIconLink = (id: SchoolIds): string => {
    const schoolName = getSchoolName(id);
    return `https://img.jx3box.com/image/school/${schoolName}.png`;
};

export const iconLink = (id: number, category: "default" | "school" = "default"): string => {
    if (category === "school") {
        return schoolIconLink(id as unknown as SchoolIds);
    }
    if (id === -1) {
        return `https://icon.jx3box.com/icon/null.png`;
    }
    return `https://icon.jx3box.com/icon/${id}.png`;
};
