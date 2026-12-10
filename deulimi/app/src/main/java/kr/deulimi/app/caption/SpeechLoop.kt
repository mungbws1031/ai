package kr.deulimi.app.caption

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Bundle
import android.os.Handler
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
 * 한국어 음성인식을 끊김 없이 이어 돌리는 반복기. 메인 스레드에서만 쓴다.
 * 인식이 끝날 때마다 다시 시작하고, 그때 나는 "띵" 소리는 알림·시스템 소리를 서비스 동안 잠시 꺼서 줄인다
 * ([StreamMuter]). 멈추면 원래 상태로 되돌린다.
 */
class SpeechLoop(
    context: Context,
    private val onPartial: (String) -> Unit,
    private val onFinal: (String) -> Unit,
    private val onFatal: () -> Unit = {},
) {
    private val appContext = context.applicationContext
    private val handler = Handler(Looper.getMainLooper())
    private val muter = StreamMuter(appContext)
    private var recognizer: SpeechRecognizer? = null
    private var started = false
    private var paused = false
    private var generation = 0 // 예약된 재시작이 낡았는지 가려낸다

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
            firstText(partialResults)?.let(onPartial)
        }

        override fun onResults(results: Bundle?) {
            if (!started || paused) return
            firstText(results)?.let(onFinal)
            scheduleRestart(0L)
        }

        override fun onError(error: Int) {
            if (!started || paused) return
            val delay = restartDelayMs(error)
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
        muter.mute()
        scheduleRestart(0L)
    }

    fun pause() {
        if (!started || paused) return
        paused = true
        generation++
        handler.removeCallbacksAndMessages(null)
        releaseRecognizer()
        muter.restore() // 통화 중에는 소리를 되돌려 둔다
    }

    fun resume() {
        if (!started || !paused) return
        paused = false
        muter.mute()
        scheduleRestart(0L)
    }

    fun stop() {
        started = false
        paused = false
        generation++
        handler.removeCallbacksAndMessages(null)
        releaseRecognizer()
        muter.restore()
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

/**
 * 시작음을 줄이려 알림·시스템 소리를 끄고, 우리가 끈 것만 정확히 되돌린다.
 * 앱이 갑자기 죽어도 폰이 계속 무음이 되지 않도록, 끈 목록을 저장해 두었다가 다음에 복구한다.
 */
class StreamMuter(context: Context) {
    private val appContext = context.applicationContext
    private val am = appContext.getSystemService(AudioManager::class.java)

    fun mute() {
        val prefs = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (prefs.contains(KEY_STREAMS)) return // 이미 우리가 꺼 둔 상태
        val before = am.ringerMode
        val ours = STREAMS.filter { !am.isStreamMute(it) }
            .onEach { runCatching { am.adjustStreamVolume(it, AudioManager.ADJUST_MUTE, 0) } }
            .filter { am.isStreamMute(it) }
        prefs.edit()
            .putStringSet(KEY_STREAMS, ours.map { it.toString() }.toSet())
            .putInt(KEY_RINGER, before)
            .apply()
    }

    fun restore() = restoreLeftover(appContext)

    companion object {
        private const val PREFS = "caption_mute"
        private const val KEY_STREAMS = "streams"
        private const val KEY_RINGER = "ringer"
        private val STREAMS = intArrayOf(AudioManager.STREAM_NOTIFICATION, AudioManager.STREAM_SYSTEM)

        /** 우리가 꺼 둔 소리를 되돌린다. 꺼 둔 게 없으면 아무것도 안 한다. */
        fun restoreLeftover(context: Context) {
            val app = context.applicationContext
            val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val saved = prefs.getStringSet(KEY_STREAMS, null) ?: return
            val am = app.getSystemService(AudioManager::class.java)
            for (s in saved.mapNotNull { it.toIntOrNull() }) {
                runCatching { am.adjustStreamVolume(s, AudioManager.ADJUST_UNMUTE, 0) }
            }
            val ringer = prefs.getInt(KEY_RINGER, am.ringerMode)
            if (am.ringerMode != ringer) runCatching { am.ringerMode = ringer }
            prefs.edit().clear().apply()
        }
    }
}
