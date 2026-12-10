package kr.deulimi.app.call

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.VibratorManager
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kr.deulimi.app.Channels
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
 * 전화가 울리는 동안의 강력 알림: 테두리 깜빡임, 손전등 깜빡임, 헤드업 알림, 알람 속성 반복 진동.
 * 수신기는 호출마다 새로 만들어지므로 상태는 프로세스 전체에서 하나만 둔다. [start]는 여러 번 불러도 한 번만 동작한다.
 * 백그라운드 스레드에서 부른다 (설정을 읽느라 잠깐 막힌다).
 */
object CallAlertController {
    private const val NOTIFICATION_ID = 6001
    private val main = Handler(Looper.getMainLooper())

    // 아래 상태는 메인 스레드에서만 건드린다.
    private var active = false
    private var overlay: EdgeFlashOverlay? = null
    private var torch: Torch? = null

    fun start(context: Context, label: String, favorite: Boolean) {
        val app = context.applicationContext
        val patterns = runCatching { runBlocking { SettingsRepo(app).patternFor.first() } }
            .getOrDefault(PatternLibrary.defaults)
        val situation = classifyCall(favorite)
        val timings = PatternLibrary.byId(patterns[situation] ?: PatternLibrary.defaults.getValue(situation)).timings
        runCatching { Channels.ensure(app, patterns) }
        val notification = runCatching { buildNotification(app, label, favorite) }.getOrNull()

        runOnMain {
            if (active) return@runOnMain
            active = true
            if (notification != null) {
                runCatching { app.getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification) }
            }
            runCatching { vibrate(app, timings) }
            runCatching { (overlay ?: EdgeFlashOverlay(app).also { overlay = it }).show() }
            runCatching { (torch ?: Torch(app).also { torch = it }).start() }
        }
    }

    /** 프로세스가 새로 떠서 상태를 잃었어도 모두 끄도록, 켜진 적이 없어도 항상 정리한다. */
    fun stop(context: Context) {
        val app = context.applicationContext
        runOnMain {
            active = false
            runCatching { overlay?.hide() }
            runCatching { (torch ?: Torch(app)).stop() }
            runCatching { app.getSystemService(VibratorManager::class.java).defaultVibrator.cancel() }
            runCatching { app.getSystemService(NotificationManager::class.java).cancel(NOTIFICATION_ID) }
        }
    }

    private fun runOnMain(block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) block() else main.post(block)
    }

    private fun vibrate(app: Context, timings: List<Long>) {
        val vibrator = app.getSystemService(VibratorManager::class.java).defaultVibrator
        val effect = VibrationEffect.createWaveform(repeatingTimings(timings), 0)
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        vibrator.vibrate(effect, attrs)
    }

    private fun buildNotification(app: Context, label: String, favorite: Boolean): Notification {
        val base = if (favorite) Channels.FAVORITE_CALL else Channels.CALL
        val open = PendingIntent.getActivity(
            app, 0,
            Intent(app, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(app, Channels.id(app, base))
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
