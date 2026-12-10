package kr.deulimi.app.caption

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioManager
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.telephony.TelephonyManager
import android.widget.Toast
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.core.CallState
import kr.deulimi.core.CaptionBuffer
import kr.deulimi.core.CaptionPolicy

/**
 * 전화 상태 여러 개(이중 SIM)와 오디오 모드를 합쳐 "지금 통화 중인지"를 정한다.
 * 가장 바쁜 상태가 이긴다 (OFFHOOK > RINGING > IDLE). 방송은 IDLE이라 해도 오디오 모드가 통화
 * 중이면 다른 SIM으로 통화 중일 수 있으니 OFFHOOK으로 본다.
 */
fun combineCallState(perSim: Collection<CallState>, audioInCall: Boolean): CallState = when {
    audioInCall || CallState.OFFHOOK in perSim -> CallState.OFFHOOK
    CallState.RINGING in perSim -> CallState.RINGING
    else -> CallState.IDLE
}

enum class StartResult { STARTED, NEED_PERMISSION, NOT_ALLOWED }

/** 오디오 모드가 통화·벨소리·인터넷 통화 중인가. */
fun isCallAudioMode(mode: Int): Boolean =
    mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_RINGTONE ||
        mode == AudioManager.MODE_IN_COMMUNICATION

/** 마이크 켜진 포그라운드 서비스: 말소리를 인식해 [CaptionOverlay]에 큰 글씨로 보여 준다. 대화는 저장하지 않는다. */
class CaptionService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val buffer = CaptionBuffer()
    private var overlay: CaptionOverlay? = null
    private var loop: SpeechLoop? = null
    private var receiverRegistered = false
    private var stopped = false
    private var started = false
    private val perSim = HashMap<Int, CallState>()

    private val phoneReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            val state = when (intent.getStringExtra(TelephonyManager.EXTRA_STATE)) {
                TelephonyManager.EXTRA_STATE_RINGING -> CallState.RINGING
                TelephonyManager.EXTRA_STATE_OFFHOOK -> CallState.OFFHOOK
                else -> CallState.IDLE
            }
            val sim = intent.getIntExtra("android.telephony.extra.SUBSCRIPTION_INDEX", -1)
                .takeIf { it != -1 } ?: intent.getIntExtra("subscription", -1)
            perSim[sim] = state
            applyCallState()
            // 오디오 모드는 방송보다 조금 늦게 바뀐다. 잠시 뒤 다시 확인한다.
            handler.postDelayed({ applyCallState() }, 1000)
            handler.postDelayed({ applyCallState() }, 3000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (started) return START_NOT_STICKY // 이미 켜져 있다
        started = true
        try {
            startForeground(NOTIFICATION_ID, buildNotification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        } catch (e: Exception) { // ForegroundServiceStartNotAllowedException, SecurityException
            Toast.makeText(this, OPEN_APP_MSG, Toast.LENGTH_LONG).show()
            stopSelf()
            return START_NOT_STICKY
        }
        StreamMuter.restoreLeftover(this) // 지난번에 앱이 죽어 남은 무음이 있으면 먼저 되돌린다
        running.value = true
        io.launch {
            val sp = SettingsRepo(applicationContext).captionTextSp.first()
            handler.post { if (!stopped) begin(sp) }
        }
        return START_NOT_STICKY
    }

    private fun begin(sp: Int) {
        val o = CaptionOverlay(
            this, sp,
            onSizeChange = { v -> io.launch { SettingsRepo(applicationContext).setCaptionTextSp(v) } },
            onClose = { stopSelf() },
        )
        try {
            o.show()
        } catch (e: Exception) { // 권한이 없어졌거나 창을 못 붙임
            Toast.makeText(this, OPEN_APP_MSG, Toast.LENGTH_LONG).show()
            stopSelf()
            return
        }
        overlay = o
        val l = SpeechLoop(
            this,
            onPartial = { buffer.onPartial(it); o.render(buffer.lines, buffer.partial) },
            onFinal = { buffer.onFinal(it); o.render(buffer.lines, buffer.partial) },
            onFatal = {
                Toast.makeText(this, "음성 인식을 쓸 수 없어요. 앱 설정을 확인해 주세요", Toast.LENGTH_LONG).show()
                stopSelf()
            },
        )
        loop = l
        ContextCompat.registerReceiver(
            this, phoneReceiver, IntentFilter(TelephonyManager.ACTION_PHONE_STATE_CHANGED),
            ContextCompat.RECEIVER_NOT_EXPORTED,
        )
        receiverRegistered = true
        o.render(buffer.lines, buffer.partial)
        l.start()
        applyCallState() // 통화 중에 켰으면 바로 쉰다
    }

    private var paused = false

    private fun applyCallState() {
        val l = loop ?: return
        val audio = getSystemService(AudioManager::class.java)
        val call = combineCallState(perSim.values, isCallAudioMode(audio.mode))
        val listen = CaptionPolicy.shouldListen(true, call)
        if (!listen && !paused) {
            paused = true
            l.pause()
        } else if (listen && paused) {
            paused = false
            l.resume()
        }
    }

    private fun buildNotification(): Notification {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "자막", NotificationManager.IMPORTANCE_LOW).apply {
                setSound(null, null)
                enableVibration(false)
            },
        )
        val stop = PendingIntent.getService(
            this, 0, Intent(this, CaptionService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        return Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("듣는 중 — 눌러서 끄기")
            .setContentIntent(stop)
            .setOngoing(true)
            .build()
    }

    override fun onDestroy() {
        stopped = true
        handler.removeCallbacksAndMessages(null)
        if (receiverRegistered) runCatching { unregisterReceiver(phoneReceiver) }
        loop?.stop()
        overlay?.hide()
        loop = null
        overlay = null
        running.value = false
        super.onDestroy()
    }

    companion object {
        const val ACTION_START = "kr.deulimi.CAPTION_START"
        const val ACTION_STOP = "kr.deulimi.CAPTION_STOP"
        private const val CHANNEL_ID = "caption"
        private const val NOTIFICATION_ID = 7001
        private const val OPEN_APP_MSG = "자막을 켜려면 앱을 열어 주세요"

        private val running = MutableStateFlow(false)

        /** 자막이 켜져 있는지. 화면과 빠른 설정 타일이 지켜본다. */
        val isRunning: StateFlow<Boolean> get() = running

        /** 마이크와 "다른 앱 위에 표시" 권한이 둘 다 있나. */
        fun hasPermissions(context: Context): Boolean =
            context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED &&
                Settings.canDrawOverlays(context)

        /** 앱이 화면에 떠 있을 때(앱 화면, 타일 투명 화면) 부른다. */
        fun start(context: Context): StartResult {
            if (!hasPermissions(context)) return StartResult.NEED_PERMISSION
            return try {
                context.startForegroundService(Intent(context, CaptionService::class.java).setAction(ACTION_START))
                StartResult.STARTED
            } catch (e: Exception) { // ForegroundServiceStartNotAllowedException, SecurityException
                Toast.makeText(context, OPEN_APP_MSG, Toast.LENGTH_LONG).show()
                StartResult.NOT_ALLOWED
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, CaptionService::class.java))
        }
    }
}
