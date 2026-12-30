type SchoolIds = keyof typeof import("@jx3box/jx3box-data/data/xf/schoolid.json");
type Gender = "male" | "female";
interface Role {
    id?: string;
    account: string;
    server: string;
    name: string;
    schoolId: SchoolIds | null;
    gender: Gender;
    canTreat?: boolean;
    skills: RoleSkill[];
    inventory: SkillBook[];
    // 角色备注
    remark?: string;
    // 本周进度
    cd?: boolean;
    cdRemark?: string;
    // 传功计数
    teachCount?: number;
    taughtCount?: number;
    // 账号内用的排序
    order?: number;
    // 表格排序
    tableOrder?: number;
    // 自定义列
    customValue?: Record<string, CustomStatValue>;
    /** 快照时间（毫秒时间戳） */
    snapshotTime?: number;
    snapshotSource?: "fengying";
    /** 游戏角色 GUID（唯一身份标识；转服、改名、转账号后保持不变）。 */
    guid?: string;
    /** 角色个人背包/仓库中的换将之印数量（不是已转换成账号余额的换将点）。 */
    exchangeSealCount?: number;
    /** 角色个人背包/仓库中的殊影残页数量（按重数 1-9 记录，显示/统计时只取魔盒当前有效的残页）。 */
    shuyingPages?: Record<number, number>;
}

interface RoleSkill {
    id: number;
    level: number;
}

interface InventoryItem {
    itemId: number;
}

interface SkillBook extends RoleSkill {
    /** 同一物品格堆叠的数量；旧数据没有该字段时按 1 本处理。 */
    count?: number;
}
