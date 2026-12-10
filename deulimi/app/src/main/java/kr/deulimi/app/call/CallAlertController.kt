package kr.deulimi.app.call

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.VibrationAttributes
import android.content.BroadcastReceiver
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.VibratorManager
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kr.deulimi.app.Channels
import kr.deulimi.app.channelId
import kr.deulimi.app.MainActivity
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.core.PatternLibrary
import kr.deulimi.core.classifyCall
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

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
    private const val HOLD_MS = 50_000L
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
    private var held: BroadcastReceiver.PendingResult? = null

    val isActive: Boolean get() = active

    private val autoStop = Runnable { stopOnMain(null) }
    private val releaseHeld = Runnable { releaseHeldNow() }

    /** @return 포그라운드 서비스를 띄웠으면 true. false면 호출한 쪽이 수신기를 붙들어 둔다([hold]). */
    fun start(context: Context, label: String, favorite: Boolean): Boolean {
        val app = context.applicationContext
        val patterns = runCatching { runBlocking { SettingsRepo(app).patternFor.first() } }
            .getOrDefault(PatternLibrary.defaults)
        val situation = classifyCall(favorite)
        val timings = PatternLibrary.byId(patterns[situation] ?: PatternLibrary.defaults.getValue(situation)).timings
        val version = Channels.currentVersion(app) // 한 번만 읽는다
        runCatching { Channels.ensure(app, patterns, version) }
        val notification = runCatching { buildNotification(app, label, favorite, version) }.getOrNull()

        if (Looper.myLooper() == Looper.getMainLooper()) return startOnMain(app, timings, notification)
        val result = AtomicBoolean(false)
        val latch = CountDownLatch(1)
        main.post {
            try {
                result.set(startOnMain(app, timings, notification))
            } finally {
                latch.countDown()
            }
        }
        latch.await(3, TimeUnit.SECONDS)
        return result.get()
    }

    private fun startOnMain(app: Context, timings: List<Long>, notification: Notification?): Boolean {
        if (active) return serviceStarted
        active = true
        appRef = app
        prefs(app).edit().putBoolean(KEY_ACTIVE, true).commit()
        foregroundNotification = notification
        // 눈에 보이는 테두리 창과 "다른 앱 위에 표시" 권한이 있어야 백그라운드에서 서비스를 시작할 수 있다. 창을 먼저 띄운다.
        runCatching { (overlay ?: EdgeFlashOverlay(app).also { overlay = it }).show() }
        serviceStarted = runCatching {
            app.startForegroundService(Intent(app, CallAlertService::class.java))
        }.isSuccess
        if (!serviceStarted && notification != null) {
            runCatching { app.getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification) }
        }
        runCatching { vibrate(app, timings) }
        runCatching { (torch ?: Torch(app).also { torch = it }).start() }
        main.removeCallbacks(autoStop)
        main.postDelayed(autoStop, MAX_RING_MS)
        return serviceStarted
    }

    /** 프로세스가 새로 떠서 상태를 잃었어도 모두 끄도록, 켜진 적이 없어도 항상 정리한다. */
    fun stop(context: Context) {
        val app = context.applicationContext
        runOnMain { stopOnMain(app) }
    }

    private fun stopOnMain(ctx: Context?) {
        val app = ctx ?: appRef ?: return
        main.removeCallbacks(autoStop)
        // 우리가 켠 손전등만 끈다. 프로세스가 중간에 죽었으면 저장해 둔 표시로 안다.
        val wasActive = active || prefs(app).getBoolean(KEY_ACTIVE, false)
        active = false
        serviceStarted = false
        foregroundNotification = null
        prefs(app).edit().putBoolean(KEY_ACTIVE, false).commit()
        runCatching { overlay?.hide() }
        runCatching { (torch ?: Torch(app)).stop(restoreOff = wasActive) }
        runCatching { app.getSystemService(VibratorManager::class.java).defaultVibrator.cancel() }
        runCatching { app.stopService(Intent(app, CallAlertService::class.java)) }
        runCatching { app.getSystemService(NotificationManager::class.java).cancel(NOTIFICATION_ID) }
        releaseHeldNow()
    }

    /** 서비스를 못 띄웠을 때: 전화가 끝나거나 50초가 지날 때까지 수신기를 끝내지 않고 쥐고 있는다. */
    fun hold(pending: BroadcastReceiver.PendingResult) {
        runOnMain {
            releaseHeldNow()
            held = pending
            main.postDelayed(releaseHeld, HOLD_MS)
        }
    }

    private fun releaseHeldNow() {
        main.removeCallbacks(releaseHeld)
        val h = held ?: return
        held = null
        runCatching { h.finish() }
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
