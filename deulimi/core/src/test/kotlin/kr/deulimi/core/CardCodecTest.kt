package kr.deulimi.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CardCodecTest {
    @Test fun roundtrip() {
        assertEquals(DefaultCards.list, CardCodec.decode(CardCodec.encode(DefaultCards.list)))
    }

    @Test fun corrupt_or_missing_falls_back() {
        assertEquals(DefaultCards.list, CardCodec.decode(null))
        assertEquals(DefaultCards.list, CardCodec.decode(""))
        assertEquals(DefaultCards.list, CardCodec.decode("{not json"))
    }

    @Test fun empty_list_stays_empty() {
        assertTrue(CardCodec.decode("[]").isEmpty())
    }

    @Test fun unknown_keys_are_ignored() {
        val json = """[{"id":"x","text":"물","category":"SHOP","extra":1}]"""
        assertEquals(listOf(Card("x", "물", CardCategory.SHOP)), CardCodec.decode(json))
    }
}
