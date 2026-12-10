package kr.deulimi.app

import android.media.AudioManager
import android.speech.SpeechRecognizer
import kr.deulimi.app.caption.combineCallState
import kr.deulimi.app.caption.isCallAudioMode
import kr.deulimi.app.caption.restartDelayMs
import kr.deulimi.core.CallState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CaptionLogicTest {
    @Test fun quietErrorsRestartImmediately() {
        assertEquals(0L, restartDelayMs(SpeechRecognizer.ERROR_NO_MATCH))
        assertEquals(0L, restartDelayMs(SpeechRecognizer.ERROR_SPEECH_TIMEOUT))
    }

    @Test fun busyAndClientWait300() {
        assertEquals(300L, restartDelayMs(SpeechRecognizer.ERROR_RECOGNIZER_BUSY))
        assertEquals(300L, restartDelayMs(SpeechRecognizer.ERROR_CLIENT))
    }

    @Test fun networkErrorsRetryLater() {
        assertEquals(1500L, restartDelayMs(SpeechRecognizer.ERROR_NETWORK))
        assertEquals(1500L, restartDelayMs(SpeechRecognizer.ERROR_SERVER))
    }

    @Test fun permissionErrorStops() {
        assertNull(restartDelayMs(SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS))
    }

    @Test fun otherSimOffhookWinsOverIdle() {
        assertEquals(CallState.OFFHOOK, combineCallState(listOf(CallState.IDLE, CallState.OFFHOOK), false))
        assertEquals(CallState.RINGING, combineCallState(listOf(CallState.IDLE, CallState.RINGING), false))
        assertEquals(CallState.IDLE, combineCallState(listOf(CallState.IDLE, CallState.IDLE), false))
        assertEquals(CallState.IDLE, combineCallState(emptyList(), false))
    }

    @Test fun audioModeInCallOverridesIdleBroadcast() {
        assertEquals(CallState.OFFHOOK, combineCallState(listOf(CallState.IDLE), true))
        assertTrue(isCallAudioMode(AudioManager.MODE_IN_CALL))
        assertTrue(isCallAudioMode(AudioManager.MODE_RINGTONE))
        assertTrue(isCallAudioMode(AudioManager.MODE_IN_COMMUNICATION))
        assertFalse(isCallAudioMode(AudioManager.MODE_NORMAL))
    }
}
