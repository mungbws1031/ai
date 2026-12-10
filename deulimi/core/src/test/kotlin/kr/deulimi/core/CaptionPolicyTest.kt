package kr.deulimi.core

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CaptionPolicyTest {
    @Test fun pauses_during_call() {
        assertFalse(CaptionPolicy.shouldListen(true, CallState.RINGING))
        assertFalse(CaptionPolicy.shouldListen(true, CallState.OFFHOOK))
        assertTrue(CaptionPolicy.shouldListen(true, CallState.IDLE))
        assertFalse(CaptionPolicy.shouldListen(false, CallState.IDLE))
    }
}
