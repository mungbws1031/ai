package kr.deulimi.core

import org.junit.Assert.assertEquals
import org.junit.Test

class CardsTest {
    @Test fun defaults_are_9_and_first_is_intro() {
        assertEquals(9, DefaultCards.list.size)
        assertEquals("귀가 잘 안 들려요. 천천히 말하거나 글로 써 주세요", DefaultCards.list[0].text)
    }

    @Test fun default_ids_and_categories() {
        assertEquals((1..9).map { "d$it" }, DefaultCards.list.map { it.id })
        assertEquals(
            listOf(
                CardCategory.DAILY, CardCategory.DAILY, CardCategory.DAILY, CardCategory.DAILY, CardCategory.DAILY,
                CardCategory.SHOP, CardCategory.SHOP,
                CardCategory.EMERGENCY, CardCategory.EMERGENCY,
            ),
            DefaultCards.list.map { it.category },
        )
    }

    @Test fun add_update_remove_move() {
        var l = listOf<Card>().added("안녕", CardCategory.DAILY, "a").added("물", CardCategory.SHOP, "b")
        l = l.updated("a", "안녕하세요", CardCategory.DAILY)
        assertEquals("안녕하세요", l[0].text)
        l = l.moved(1, 0)
        assertEquals("b", l[0].id)
        l = l.removed("b")
        assertEquals(listOf("a"), l.map { it.id })
    }

    @Test fun blank_text_rejected() {
        val l = DefaultCards.list
        assertEquals(l, l.added("  ", CardCategory.DAILY, "x"))
        assertEquals(l, l.updated(l[0].id, "", CardCategory.DAILY))
    }

    @Test fun text_is_trimmed_when_added_or_updated() {
        val l = listOf<Card>().added("  물  ", CardCategory.SHOP, "a")
        assertEquals("물", l[0].text)
        assertEquals("병원", l.updated("a", " 병원 ", CardCategory.HOSPITAL)[0].text)
    }

    @Test fun moved_with_out_of_range_indices_returns_unchanged() {
        val l = DefaultCards.list
        assertEquals(l, l.moved(-1, 0))
        assertEquals(l, l.moved(0, -1))
        assertEquals(l, l.moved(0, l.size))
        assertEquals(l, l.moved(l.size, 0))
    }

    @Test fun updated_with_unknown_id_returns_unchanged() {
        val l = DefaultCards.list
        assertEquals(l, l.updated("nope", "새 문장", CardCategory.DAILY))
    }

    @Test fun removed_with_unknown_id_returns_unchanged() {
        val l = DefaultCards.list
        assertEquals(l, l.removed("nope"))
    }
}
