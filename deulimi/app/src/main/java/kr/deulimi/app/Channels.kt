package kr.deulimi.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.core.PatternLibrary
import kr.deulimi.core.Situation

/** 알림 채널 id. 진동은 채널을 만든 뒤에는 못 바꾸므로 버전을 붙여 새로 만든다 (예: `call_v3`). */
fun channelId(base: String, version: Int): String = "${base}_v$version"

object Channels {
    const val CALL = "call"
    const val FAVORITE_CALL = "favorite_call"
    const val SMS = "sms"
    const val KAKAO = "kakao"
    const val OTHER = "other"

    /** 부재중 전화 지속 알림용. 조용하고 진동 없음. 버전을 붙이지 않는다. */
    const val MISSED = "missed"

    private val situations = mapOf(
        CALL to Situation.CALL,
        FAVORITE_CALL to Situation.FAVORITE_CALL,
        SMS to Situation.SMS,
        KAKAO to Situation.KAKAO,
        OTHER to Situation.OTHER,
    )

    private val names = mapOf(
        CALL to "전화",
        FAVORITE_CALL to "즐겨찾기 전화",
        SMS to "문자",
        KAKAO to "카카오톡",
        OTHER to "기타 앱",
    )

    /** 지금 쓰는 채널 버전. 읽지 못하면 1. (백그라운드 스레드에서 부른다.) */
    fun currentVersion(context: Context): Int =
        runCatching { runBlocking { SettingsRepo(context).channelVersion.first() } }.getOrDefault(1)

    /** [base] 채널의 현재 버전 id. */
    fun id(context: Context, base: String): String = channelId(base, currentVersion(context))

    /**
     * [version]은 한 번 읽은 값을 넘겨 쓴다. 채널을 (없으면) 만들고, 옛 버전 채널은 지운다.
     * 전화 채널은 진동을 끄고(진동은 알림 컨트롤러가 알람 속성으로 직접 울린다) 방해금지를 무시한다.
     * "기타 앱" 채널은 중요도 기본: 진동은 하지만 화면 위 배너는 띄우지 않는다 (새 버전 채널부터 적용).
     * 채널 하나를 만들거나 지우다 실패해도(예: 울리는 중인 포그라운드 서비스 알림이 쓰는 채널을 지우려 할 때
     * SecurityException) 앱이 꺼지지 않게 하나씩 runCatching으로 감싼다. 지우지 못한 옛 채널은 다음에 지운다.
     */
    fun ensure(context: Context, patterns: Map<Situation, String>, version: Int = currentVersion(context)) {
        val nm = context.getSystemService(NotificationManager::class.java)
        for ((base, situation) in situations) {
            val id = channelId(base, version)
            val isCall = base == CALL || base == FAVORITE_CALL
            // 전화 채널은 매번 다시 만든다: 방해금지 무시는 알림 정책 접근이 있을 때 만들거나 갱신해야 적용된다.
            if (isCall || nm.getNotificationChannel(id) == null) runCatching {
                val importance = if (base == OTHER) NotificationManager.IMPORTANCE_DEFAULT else NotificationManager.IMPORTANCE_HIGH
                val ch = NotificationChannel(id, names.getValue(base), importance)
                ch.setSound(null, null)
                ch.lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                if (isCall) {
                    ch.enableVibration(false)
                    ch.setBypassDnd(true)
                } else {
                    val pid = patterns[situation] ?: PatternLibrary.defaults.getValue(situation)
                    ch.enableVibration(true)
                    ch.vibrationPattern = PatternLibrary.byId(pid).timings.toLongArray()
                }
                nm.createNotificationChannel(ch)
            }
            // 옛 버전 채널 정리
            runCatching { nm.notificationChannels }.getOrDefault(emptyList())
                .filter { it.id.startsWith("${base}_v") && it.id != id }
                .forEach { old -> runCatching { nm.deleteNotificationChannel(old.id) } }
        }
        if (nm.getNotificationChannel(MISSED) == null) runCatching {
            val ch = NotificationChannel(MISSED, "부재중 전화", NotificationManager.IMPORTANCE_LOW)
            ch.enableVibration(false)
            ch.setSound(null, null)
            nm.createNotificationChannel(ch)
        }
    }
}
