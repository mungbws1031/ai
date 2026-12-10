package kr.deulimi.app.caption

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.SystemClock
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer

/**
 * 인식 오류 뒤 다시 듣기까지 기다릴 시간(ms). null이면 다시 해도 소용없으니 멈춘다.
 * 조용했던 경우(NO_MATCH, SPEECH_TIMEOUT)는 바로, 인식기가 바쁘거나 클라이언트 오류면 300ms 뒤,
 * 서버·네트워크·오디오 문제는 잠깐 쉬었다가 다시 시도한다.
 */
fun restartDelayMs(errorCode: Int): Long? = when (errorCode) {
    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> 0L
    SpeechRecognizer.ERROR_RECOGNIZER_BUSY, SpeechRecognizer.ERROR_CLIENT -> 300L
    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT,
    SpeechRecognizer.ERROR_SERVER, SpeechRecognizer.ERROR_AUDIO,
    -> 1500L
    10, 11 -> 1000L // TOO_MANY_REQUESTS, SERVER_DISCONNECTED (API 31+)
    else -> null // 권한 없음, 언어 지원 안 됨 등
}

/**
 * [restartDelayMs]에 더해, 조용함·오디오 오류가 2초 안에 3번 이상 이어지면(말이 없는 중) 최소 1초 쉰다.
 * 인식 결과가 한 번이라도 나오면 [consecutive]는 1부터 다시 센다.
 */
fun nextRestartDelayMs(errorCode: Int, consecutive: Int): Long? {
    val base = restartDelayMs(errorCode) ?: return null
    val quiet = errorCode == SpeechRecognizer.ERROR_NO_MATCH ||
        errorCode == SpeechRecognizer.ERROR_SPEECH_TIMEOUT || errorCode == SpeechRecognizer.ERROR_AUDIO
    return if (quiet && consecutive >= 3) maxOf(base, 1000L) else base
}

/**
 * 한국어 음성인식을 끊김 없이 이어 돌리는 반복기. 메인 스레드에서만 쓴다.
 * 인식이 끝날 때마다 다시 시작한다. 사용자의 소리 크기·무음 설정은 건드리지 않는다.
 */
class SpeechLoop(
    context: Context,
    private val onPartial: (String) -> Unit,
    private val onFinal: (String) -> Unit,
    private val onFatal: () -> Unit = {},
) {
    private val appContext = context.applicationContext
    private val handler = Handler(Looper.getMainLooper())
    private var lastErrorAt = 0L
    private var quietStreak = 0
    private var recognizer: SpeechRecognizer? = null
    private var started = false
    private var paused = false
    private var generation = 0 // 예약된 재시작이 낡았는지 가려낸다

    private companion object {
        const val STREAK_WINDOW_MS = 2000L
    }

    private val intent: Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ko-KR")
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, false)
        putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, appContext.packageName)
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {}
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(eventType: Int, params: Bundle?) {}

        override fun onPartialResults(partialResults: Bundle?) {
            if (!started || paused) return
            quietStreak = 0
            firstText(partialResults)?.let(onPartial)
        }

        override fun onResults(results: Bundle?) {
            if (!started || paused) return
            firstText(results)?.let(onFinal)
            quietStreak = 0
            scheduleRestart(0L)
        }

        override fun onError(error: Int) {
            if (!started || paused) return
            val now = SystemClock.elapsedRealtime()
            quietStreak = if (now - lastErrorAt < STREAK_WINDOW_MS) quietStreak + 1 else 1
            lastErrorAt = now
            val delay = nextRestartDelayMs(error, quietStreak)
            if (delay == null) {
                stop()
                onFatal()
            } else {
                scheduleRestart(delay)
            }
        }
    }

    private fun firstText(b: Bundle?): String? =
        b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.takeIf { it.isNotBlank() }

    fun start() {
        if (started) return
        if (!SpeechRecognizer.isRecognitionAvailable(appContext)) {
            onFatal()
            return
        }
        started = true
        paused = false
        scheduleRestart(0L)
    }

    fun pause() {
        if (!started || paused) return
        paused = true
        generation++
        handler.removeCallbacksAndMessages(null)
        releaseRecognizer()
    }

    fun resume() {
        if (!started || !paused) return
        paused = false
        scheduleRestart(0L)
    }

    fun stop() {
        started = false
        paused = false
        generation++
        handler.removeCallbacksAndMessages(null)
        releaseRecognizer()
    }

    private fun scheduleRestart(delayMs: Long) {
        val g = ++generation
        handler.postDelayed({ if (g == generation && started && !paused) listen() }, delayMs)
    }

    private fun listen() {
        val r = recognizer ?: SpeechRecognizer.createSpeechRecognizer(appContext).also {
            it.setRecognitionListener(listener)
            recognizer = it
        }
        try {
            r.cancel()
            r.startListening(intent)
        } catch (e: RuntimeException) {
            // 인식기를 새로 만들어 300ms 뒤 다시 해 본다.
            releaseRecognizer()
            scheduleRestart(300L)
        }
    }

    private fun releaseRecognizer() {
        recognizer?.let {
            runCatching { it.cancel() }
            runCatching { it.destroy() }
        }
        recognizer = null
    }
}
