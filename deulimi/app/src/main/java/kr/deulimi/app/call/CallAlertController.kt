package kr.deulimi.app.call

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.VibrationAttributes
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.VibratorManager
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kr.deulimi.app.Channels
import kr.deulimi.app.channelId
import kr.deulimi.app.MainActivity
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.core.PatternLibrary
import kr.deulimi.core.classifyCall

private const val REPEAT_GAP_MS = 800L

/**
 * 반복 진동용 타이밍. [대기, 진동, ...] 형식이 진동으로 끝나면 처음으로 돌아갈 때 이어붙지 않도록 쉬는 칸을 붙인다.
 */
fun repeatingTimings(timings: List<Long>): LongArray =
    (if (timings.size % 2 == 0) timings + REPEAT_GAP_MS else timings).toLongArray()

/**
 * 전화가 울리는 동안의 강력 알림: 테두리 깜빡임, 손전등 깜빡임, 알람 속성 반복 진동,
 * 그리고 헤드업 알림을 가진 짧은 포그라운드 서비스([CallAlertService])로 프로세스 유지.
 * 수신기는 호출마다 새로 만들어지므로 상태는 프로세스 전체에서 하나만 둔다. [start]는 여러 번 불러도 한 번만 동작한다.
 * 백그라운드 스레드에서 부른다 (설정을 읽고 메인 스레드 작업을 기다린다).
 */
object CallAlertController {
    const val NOTIFICATION_ID = 6001
    private const val MAX_RING_MS = 3 * 60_000L
    private const val FIRST_DRAW_TIMEOUT_MS = 1_000L
    private const val RETRY_MS = 400L
    private val main = Handler(Looper.getMainLooper())

    /** 서비스가 startForeground에 쓰는 알림. */
    @Volatile
    var foregroundNotification: Notification? = null
        private set

    // 아래 상태는 메인 스레드에서만 건드린다.
    private var active = false
    private var serviceStarted = false
    private var overlay: EdgeFlashOverlay? = null
    private var torch: Torch? = null
    private var serviceAttempted = false
    private var generation = 0
    private var callback: TelephonyCallback? = null

    val isActive: Boolean get() = active

    private val autoStop = Runnable { stopOnMain(null) }

    /** 호출한 쪽은 기다리지 않는다. 실제 작업은 메인 스레드에서 한다. */
    fun start(context: Context, label: String, favorite: Boolean) {
        val app = context.applicationContext
        val patterns = runCatching { runBlocking { SettingsRepo(app).patternFor.first() } }
            .getOrDefault(PatternLibrary.defaults)
        val situation = classifyCall(favorite)
        val timings = PatternLibrary.byId(patterns[situation] ?: PatternLibrary.defaults.getValue(situation)).timings
        val version = Channels.currentVersion(app) // 한 번만 읽는다
        runCatching { Channels.ensure(app, patterns, version) }
        val notification = runCatching { buildNotification(app, label, favorite, version) }.getOrNull()
        runOnMain { startOnMain(app, timings, notification) }
    }

    private fun startOnMain(app: Context, timings: List<Long>, notification: Notification?) {
        if (active) return
        active = true
        appRef = app
        val gen = ++generation
        serviceAttempted = false
        prefs(app).edit().putBoolean(KEY_ACTIVE, true).apply()
        foregroundNotification = notification
        runCatching { vibrate(app, timings) }
        runCatching { (torch ?: Torch(app).also { torch = it }).start() }
        // 눈에 보이는 테두리 창과 "다른 앱 위에 표시" 권한이 있어야 백그라운드에서 서비스를 시작할 수 있다.
        // 첫 프레임이 실제로 그려진 뒤에 서비스를 시작한다. 창을 못 띄우면 바로 시도한다.
        val shown = runCatching {
            (overlay ?: EdgeFlashOverlay(app).also { overlay = it }).show { tryStartService(app, gen) }
        }.getOrDefault(false)
        if (shown) main.postDelayed({ tryStartService(app, gen) }, FIRST_DRAW_TIMEOUT_MS) else tryStartService(app, gen)
        main.removeCallbacks(autoStop)
        main.postDelayed(autoStop, MAX_RING_MS)
    }

    private fun tryStartService(app: Context, gen: Int) {
        if (!active || gen != generation || serviceAttempted) return
        serviceAttempted = true
        doStartService(app, gen, canRetry = true)
    }

    private fun doStartService(app: Context, gen: Int, canRetry: Boolean) {
        if (!active || gen != generation) return
        serviceStarted = runCatching {
            app.startForegroundService(Intent(app, CallAlertService::class.java))
        }.isSuccess
        if (serviceStarted) return
        if (canRetry) {
            main.postDelayed({ doStartService(app, gen, canRetry = false) }, RETRY_MS)
            return
        }
        fallBackWithoutService(app)
    }

    /** 서비스가 거절됐다: 알림은 직접 띄우고, 전화가 끝나는 것은 프로세스 안에서 직접 지켜본다. */
    private fun fallBackWithoutService(app: Context) {
        serviceStarted = false
        foregroundNotification?.let {
            runCatching { app.getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, it) }
        }
        watchCallState(app)
    }

    /** 서비스가 떴지만 startForeground가 예외로 실패했다. 아직 울리는 중이면 거절 경로로 넘어간다. */
    fun onServiceRefused(context: Context) {
        val app = context.applicationContext
        runOnMain { if (active) fallBackWithoutService(app) }
    }

    /** 수신기가 늦거나 막혀도 전화가 끝나면(IDLE/OFFHOOK) 알림을 끈다. */
    private fun watchCallState(app: Context) {
        if (callback != null) return
        // 등록하자마자 기본 SIM의 상태가 한 번 온다. 다른 SIM으로 걸려 온 전화면 IDLE일 수 있으니,
        // 이 콜백이 RINGING을 본 뒤의 변화만 믿는다. 나머지는 수신기의 IDLE/OFFHOOK과 3분 제한이 맡는다.
        val cb = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
            private var sawRinging = false
            override fun onCallStateChanged(state: Int) {
                if (state == TelephonyManager.CALL_STATE_RINGING) sawRinging = true
                else if (sawRinging) stopOnMain(null)
            }
        }
        try {
            app.getSystemService(TelephonyManager::class.java).registerTelephonyCallback(app.mainExecutor, cb)
            callback = cb
        } catch (_: RuntimeException) {
        }
    }

    /** 프로세스가 새로 떠서 상태를 잃었어도 모두 끄도록, 켜진 적이 없어도 항상 정리한다. */
    fun stop(context: Context) {
        val app = context.applicationContext
        runOnMain { stopOnMain(app) }
    }

    private fun stopOnMain(ctx: Context?) {
        val app = ctx ?: appRef ?: return
        main.removeCallbacks(autoStop)
        generation++ // 이전 울림의 예약된 서비스 시작이 새 울림에 끼어들지 못하게 한다
        // 우리가 켠 손전등만 끈다. 프로세스가 중간에 죽었으면 저장해 둔 표시로 안다.
        val wasActive = active || prefs(app).getBoolean(KEY_ACTIVE, false)
        active = false
        serviceStarted = false
        serviceAttempted = false
        foregroundNotification = null
        prefs(app).edit().putBoolean(KEY_ACTIVE, false).apply()
        callback?.let { cb ->
            callback = null
            runCatching { app.getSystemService(TelephonyManager::class.java).unregisterTelephonyCallback(cb) }
        }
        runCatching { overlay?.hide() }
        runCatching { (torch ?: Torch(app)).stop(restoreOff = wasActive) }
        runCatching { app.getSystemService(VibratorManager::class.java).defaultVibrator.cancel() }
        // 포그라운드가 된 서비스만 멈춘다. 시작 요청만 하고 아직 onStartCommand 전이면 여기서 멈추면 앱이 꺼진다
        // ("did not then call startForeground"). 그 경우 서비스가 곧 isActive=false를 보고 스스로 멈춘다.
        if (CallAlertService.inForeground) {
            runCatching { app.stopService(Intent(app, CallAlertService::class.java)) }
        }
        runCatching { app.getSystemService(NotificationManager::class.java).cancel(NOTIFICATION_ID) }
    }

    private var appRef: Context? = null

    private fun prefs(app: Context) = app.getSharedPreferences("call_alert", Context.MODE_PRIVATE)

    private const val KEY_ACTIVE = "active"

    private fun runOnMain(block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) block() else main.post(block)
    }

    private fun vibrate(app: Context, timings: List<Long>) {
        val vibrator = app.getSystemService(VibratorManager::class.java).defaultVibrator
        val effect = VibrationEffect.createWaveform(repeatingTimings(timings), 0)
        vibrator.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
    }

    private fun buildNotification(app: Context, label: String, favorite: Boolean, version: Int): Notification {
        val base = if (favorite) Channels.FAVORITE_CALL else Channels.CALL
        val open = PendingIntent.getActivity(
            app, 0,
            Intent(app, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(app, channelId(base, version))
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle("📞 $label 전화")
            .setContentIntent(open)
            .setCategory(Notification.CATEGORY_CALL)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .build()
    }
}
