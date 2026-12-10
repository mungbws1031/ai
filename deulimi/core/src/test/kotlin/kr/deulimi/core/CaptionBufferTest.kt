package kr.deulimi.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CaptionBufferTest {
    @Test fun final_moves_partial_to_lines() {
        val b = CaptionBuffer()
        b.onPartial("밥 먹")
        assertEquals("밥 먹", b.partial)
        b.onFinal("밥 먹었어?")
        assertEquals(listOf("밥 먹었어?"), b.lines)
        assertEquals("", b.partial)
    }

    @Test fun caps_lines() {
        val b = CaptionBuffer(maxLines = 5)
        repeat(8) { b.onFinal("문장$it") }
        assertEquals((3..7).map { "문장$it" }, b.lines)
    }

    @Test fun blank_final_ignored() {
        val b = CaptionBuffer()
        b.onPartial("음")
        b.onFinal("   ")
        assertTrue(b.lines.isEmpty())
        assertEquals("", b.partial)
    }

    @Test fun lines_is_read_only_copy() {
        val b = CaptionBuffer()
        b.onFinal("가")
        val snapshot = b.lines
        b.onFinal("나")
        assertEquals(listOf("가"), snapshot)
        assertEquals(listOf("가", "나"), b.lines)
    }

    @Test fun clear_empties_lines_and_partial() {
        val b = CaptionBuffer()
        b.onFinal("가")
        b.onPartial("나")
        b.clear()
        assertTrue(b.lines.isEmpty())
        assertEquals("", b.partial)
    }
}
