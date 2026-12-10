package kr.deulimi.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class VibrationTest {
    @Test
    fun library_has_7_patterns_with_unique_ids() {
        assertEquals(7, PatternLibrary.all.size)
        assertEquals(7, PatternLibrary.all.map { it.id }.toSet().size)
    }

    @Test
    fun every_pattern_starts_with_zero_and_has_vibration() {
        PatternLibrary.all.forEach {
            assertEquals(0L, it.timings[0])
            assertTrue(it.timings.size >= 2)
            assertTrue(it.timings.all { t -> t >= 0 })
        }
    }

    @Test
    fun every_situation_has_default_and_call_differs_from_favorite_and_sms() {
        Situation.values().forEach { assertNotNull(PatternLibrary.defaults[it]) }
        assertNotEquals(PatternLibrary.defaults[Situation.CALL], PatternLibrary.defaults[Situation.FAVORITE_CALL])
        assertNotEquals(PatternLibrary.defaults[Situation.CALL], PatternLibrary.defaults[Situation.SMS])
    }

    @Test
    fun unknown_id_falls_back() {
        assertEquals(PatternLibrary.byId(PatternLibrary.defaults[Situation.OTHER]!!), PatternLibrary.byId("nope"))
    }

    @Test
    fun classify() {
        assertEquals(Situation.KAKAO, classifyNotification("com.kakao.talk"))
        assertEquals(Situation.SMS, classifyNotification("com.samsung.android.messaging"))
        assertEquals(Situation.SMS, classifyNotification("com.google.android.apps.messaging"))
        assertEquals(Situation.OTHER, classifyNotification("com.example"))
        assertEquals(Situation.FAVORITE_CALL, classifyCall(true))
        assertEquals(Situation.CALL, classifyCall(false))
    }

    @Test
    fun situation_labels_are_korean() {
        assertEquals("전화", Situation.CALL.label)
        assertEquals("즐겨찾기 전화", Situation.FAVORITE_CALL.label)
        assertEquals("문자", Situation.SMS.label)
        assertEquals("카카오톡", Situation.KAKAO.label)
        assertEquals("기타 앱", Situation.OTHER.label)
    }

    @Test
    fun pattern_total_length_is_at_most_3000ms() {
        PatternLibrary.all.forEach { assertTrue(it.id, it.timings.sum() <= 3000L) }
    }
}
