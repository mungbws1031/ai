package kr.deulimi.app

import kr.deulimi.app.call.MissedCallStore
import kr.deulimi.app.call.missedBannerText
import kr.deulimi.app.call.phoneStateOf
import kr.deulimi.app.call.repeatingTimings
import kr.deulimi.core.CallState
import kr.deulimi.core.MissedCall
import kr.deulimi.core.MissedCallTracker
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ChannelIdsTest {
    @Test fun channel_id_has_version_suffix() {
        assertEquals("call_v3", channelId("call", 3))
        assertEquals("favorite_call_v1", channelId("favorite_call", 1))
    }

    @Test fun phone_state_mapping() {
        assertEquals(CallState.RINGING, phoneStateOf("RINGING"))
        assertEquals(CallState.OFFHOOK, phoneStateOf("OFFHOOK"))
        assertEquals(CallState.IDLE, phoneStateOf("IDLE"))
        assertNull(phoneStateOf("ringing"))
        assertNull(phoneStateOf(""))
        assertNull(phoneStateOf(null))
    }

    @Test fun repeating_timings_adds_gap_only_when_ending_in_vibration() {
        assertArrayEquals(longArrayOf(0, 120, 120, 120, 800), repeatingTimings(listOf(0, 120, 120, 120)))
        assertArrayEquals(longArrayOf(0, 150, 120, 150, 800), repeatingTimings(listOf(0, 150, 120, 150, 800)))
    }

    @Test fun tracker_snapshot_json_round_trip() {
        val t = MissedCallTracker()
        t.onState(CallState.RINGING, "엄마", 100)
        t.onState(CallState.IDLE, "엄마", 200)
        t.onState(CallState.RINGING, "아빠", 300)
        val back = MissedCallStore.decode(MissedCallStore.encode(t.snapshot()))
        assertEquals(t.snapshot(), back)
        val restored = MissedCallTracker(back)
        restored.onState(CallState.IDLE, "아빠", 400)
        assertEquals(listOf(MissedCall("엄마", 100), MissedCall("아빠", 300)), restored.missed)
    }

    @Test fun decode_garbage_gives_empty() {
        assertTrue(MissedCallStore.decode("not json").missed.isEmpty())
        assertTrue(MissedCallStore.decode(null).missed.isEmpty())
    }

    @Test fun banner_text_format() {
        val text = missedBannerText(2, "엄마", 0L)
        assertTrue(text.startsWith("부재중 전화 2건 — 엄마 "))
        assertTrue(Regex("\\d{2}:\\d{2}$").containsMatchIn(text))
    }
}
