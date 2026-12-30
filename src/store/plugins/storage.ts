import { PiniaPluginContext } from "pinia";
import { BROWSE_STORE_PREFIX, isBrowseMode } from "@/utils/browseMode";

// 浏览窗口只把这些查看页面需要的 store 存到本窗口 sessionStorage；
// 绝不能读写 localStorage 里自己账号的 role/setting，否则两个窗口会互相覆盖。
const BROWSE_SESSION_STORES = new Set(["role", "setting"]);

const storage = (context: PiniaPluginContext) => {
    const { store } = context;

    if (isBrowseMode()) {
        if (!BROWSE_SESSION_STORES.has(store.$id)) return;
        const key = `${BROWSE_STORE_PREFIX}${store.$id}`;
        try {
            const data = sessionStorage.getItem(key);
            if (data) store.$patch(JSON.parse(data));
        } catch (error) {
            console.warn(`载入浏览窗口状态 ${store.$id} 失败`, error);
        }
        store.$subscribe((_mutation, state) => {
            try {
                sessionStorage.setItem(key, JSON.stringify(state));
            } catch (error) {
                console.warn(`保存浏览窗口状态 ${store.$id} 失败`, error);
            }
        });
        return;
    }

    const data = localStorage.getItem(store.$id);
    if (data) {
        store.$patch(JSON.parse(data));
        console.log(`Loaded ${store.$id} from localStorage`);
    }

    store.$subscribe((_mutation, state) => {
        localStorage.setItem(store.$id, JSON.stringify(state));
    });
};

export default storage;
