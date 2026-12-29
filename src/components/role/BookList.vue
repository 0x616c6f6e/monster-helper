<template>
    <n-flex class="m-book-container" vertical :size="6">
        <n-flex
            class="m-book-item"
            :class="`quality-${book.itemQuality}`"
            :size="6"
            :align="'center'"
            v-for="(book, index) in renderBookItem"
            :key="index"
        >
            <img class="u-icon size-[24px]" :src="iconLink(book.iconId)" alt="" />
            <span class="u-name">{{ book.itemName }}</span>
            <span class="u-count">x {{ book.count }}</span>
            <n-button @click="emits('use-book', book)" text>
                <template #icon>
                    <i-lets-icons:ticket-use />
                </template>
            </n-button>
        </n-flex>
    </n-flex>
</template>

<script setup lang="ts">
import { MonsterSkillBook } from "@/services/game";
import { useGameStore } from "@/store/game";
import { iconLink } from "@/utils/game";
import { EXCHANGE_SEAL_BOOK_ID, TONGBEN_JIEXI_BOOK_ID } from "@/assets/data/game";
import { groupBy, sumBy } from "lodash";

const props = defineProps<{
    books: SkillBook[];
}>();
const renderBookItem = computed(() => {
    const result: MonsterSkillBook[] = [];
    const bookGroup = groupBy(props.books, (b) => `${b.id}-${b.level}`);
    for (const key in bookGroup) {
        const book = bookGroup[key][0];
        const skillBook = useGameStore().bookMap?.[book.id]?.[book.level];
        if (!skillBook) continue;
        result.push({
            ...skillBook,
            count: sumBy(bookGroup[key], (item) => item.count ?? 1),
        });
    }
    // 换将之印、通本固定在最前；招式要诀按重数从高到低排列。
    const specialRank = (skillId: number) =>
        skillId === EXCHANGE_SEAL_BOOK_ID ? 0 : skillId === TONGBEN_JIEXI_BOOK_ID ? 1 : 2;
    return result.sort((a, b) => {
        const rankDiff = specialRank(a.skillId) - specialRank(b.skillId);
        if (rankDiff !== 0) return rankDiff;
        if (specialRank(a.skillId) !== 2) return 0;
        // 重数高的在上；同重数时蓝书（品质 3）排在紫书（品质 4）前面。
        return b.level - a.level || a.itemQuality - b.itemQuality;
    });
});

const emits = defineEmits<{
    (e: "use-book", book: MonsterSkillBook): void;
}>();
</script>

<style lang="less" scoped>
.m-book-container {
    background-color: #1c2022;
    padding: 10px;
    overflow-y: auto;
    .scrollbar();

    .m-book-item {
        &.quality-3 {
            color: rgb(0, 126, 255);
        }
        &.quality-4 {
            color: rgb(254, 45, 254);
        }

        .u-icon {
            background: transparent;
        }
    }

    .u-count {
        margin-right: 10px;
    }
}
</style>
