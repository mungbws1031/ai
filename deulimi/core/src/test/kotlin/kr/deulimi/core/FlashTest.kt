package kr.deulimi.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class FlashTest {
    @Test
    fun flash_is_below_3hz() {
        assertTrue(FlashTiming.hz() < 3.0)
    }

    @Test
    fun flash_period_is_400ms_at_2_5hz() {
        assertEquals(400L, FlashTiming.ON_MS + FlashTiming.OFF_MS)
        assertEquals(2.5, FlashTiming.hz(), 0.0001)
    }
}
