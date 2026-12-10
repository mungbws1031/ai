package kr.deulimi.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MissedCallTrackerTest {
    @Test fun short_ring_then_idle_is_missed() {
        val t = MissedCallTracker()
        t.onState(CallState.RINGING, "엄마", 1000)
        t.onState(CallState.IDLE, "엄마", 1500)
        assertEquals(listOf(MissedCall("엄마", 1000)), t.missed)
    }

    @Test fun answered_is_not_missed() {
        val t = MissedCallTracker()
        t.onState(CallState.RINGING, "엄마", 1)
        t.onState(CallState.OFFHOOK, "엄마", 2)
        t.onState(CallState.IDLE, "엄마", 3)
        assertTrue(t.missed.isEmpty())
    }

    @Test fun two_missed_calls_and_ack() {
        val t = MissedCallTracker()
        listOf("A" to 1L, "B" to 10L).forEach { (n, at) ->
            t.onState(CallState.RINGING, n, at)
            t.onState(CallState.IDLE, n, at + 1)
        }
        assertEquals(listOf("A", "B"), t.missed.map { it.label })
        t.acknowledge()
        assertTrue(t.missed.isEmpty())
    }

    @Test fun duplicate_states_not_double_counted() {
        val t = MissedCallTracker()
        t.onState(CallState.IDLE, "", 0)
        t.onState(CallState.IDLE, "", 1)
        t.onState(CallState.RINGING, "엄마", 2)
        t.onState(CallState.RINGING, "엄마", 3)
        t.onState(CallState.IDLE, "엄마", 4)
        t.onState(CallState.IDLE, "엄마", 5)
        assertEquals(listOf(MissedCall("엄마", 2)), t.missed)
    }

    @Test fun missed_is_read_only_copy() {
        val t = MissedCallTracker()
        t.onState(CallState.RINGING, "엄마", 1)
        t.onState(CallState.IDLE, "엄마", 2)
        val snapshot = t.missed
        t.acknowledge()
        assertEquals(1, snapshot.size)
        assertTrue(t.missed.isEmpty())
    }

    @Test fun snapshot_restore_continues_mid_ring() {
        val a = MissedCallTracker()
        a.onState(CallState.RINGING, "엄마", 5)
        val b = MissedCallTracker(a.snapshot())
        b.onState(CallState.RINGING, "엄마", 6) // 중복이므로 무시
        b.onState(CallState.IDLE, "엄마", 7)
        assertEquals(listOf(MissedCall("엄마", 5)), b.missed)
    }

    @Test fun snapshot_restore_keeps_missed_list() {
        val a = MissedCallTracker()
        a.onState(CallState.RINGING, "A", 1)
        a.onState(CallState.IDLE, "A", 2)
        val b = MissedCallTracker(a.snapshot())
        assertEquals(listOf(MissedCall("A", 1)), b.missed)
        b.acknowledge()
        assertTrue(b.missed.isEmpty())
        assertEquals(1, a.missed.size)
    }
}
