package kr.deulimi.app.vibe

import android.Manifest
import android.app.Notification
import android.app.NotificationManager
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.service.notification.NotificationListenerService.Ranking
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kr.deulimi.app.Channels
import kr.deulimi.core.Situation
import kr.deulimi.core.classifyNotification

/**
 * 문자·카톡·기타 앱 알림이 오면, 내용 없는 짧은 알림을 해당 상황 채널로 올려 채널 진동을 울리고 3초 뒤 지운다.
 */
class AlertListenerService : NotificationListenerService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val main = Handler(Looper.getMainLooper())
    private val deduper = Deduper(2000)
    // 지금 올라와 있는 알림 key (내용은 저장하지 않는다). 지워지면 뺀다.
    private val seenKeys = LinkedHashSet<String>()

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        synchronized(seenKeys) { seenKeys.remove(sbn.key) }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val pkg = sbn.packageName ?: return
        if (pkg == packageName || pkg in PHONE_PACKAGES) return
        if (sbn.isOngoing) return
        if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        val situation = classifyNotification(pkg)
        // 시스템이 조용히 두는 알림·갱신은 "기타 앱" 진동을 울리지 않는다 (중복 막기 창도 쓰지 않게 먼저 거른다).
        val ranking = Ranking()
        val known = runCatching { currentRanking?.getRanking(sbn.key, ranking) == true }.getOrDefault(false)
        // 같은 알림(key)을 처음 보는지: "한 번만 알림" 앱도 첫 알림은 울리고, 그 뒤 갱신만 거른다.
        val seenBefore = synchronized(seenKeys) {
            val had = !seenKeys.add(sbn.key)
            if (seenKeys.size > MAX_SEEN) seenKeys.remove(seenKeys.first())
            had
        }
        val wanted = shouldRelay(
            situation,
            importance = if (known) ranking.importance else null,
            flags = sbn.notification.flags,
            ambient = known && ranking.isAmbient,
            seenBefore = seenBefore,
        )
        if (!wanted) return
        val now = System.currentTimeMillis()
        val ok = synchronized(deduper) { deduper.accept(pkg, now) }
        if (!ok) return
        scope.launch { runCatching { relay(situation) } }
    }

    private fun relay(situation: Situation) {
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val (base, title, id) = when (situation) {
            Situation.KAKAO -> Triple(Channels.KAKAO, "💬 카카오톡이 왔어요", ID_KAKAO)
            Situation.SMS -> Triple(Channels.SMS, "✉️ 문자가 왔어요", ID_SMS)
            else -> Triple(Channels.OTHER, "🔔 알림이 왔어요", ID_OTHER)
        }
        val channel = Channels.id(this, base)
        val nm = getSystemService(NotificationManager::class.java)
        val n = Notification.Builder(this, channel)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(title)
            .setAutoCancel(true)
            .build()
        nm.notify(id, n)
        // 같은 id가 3초 안에 다시 오면 이전 지우기 예약을 없애고 새로 3초를 센다 (메인 스레드에서만 다룬다).
        main.post {
            cancelers.remove(id)?.let { main.removeCallbacks(it) }
            val r = Runnable {
                cancelers.remove(id)
                nm.cancel(id)
            }
            cancelers[id] = r
            main.postDelayed(r, 3000)
        }
    }

    // id → 예약된 지우기. 메인 스레드에서만 쓴다.
    private val cancelers = HashMap<Int, Runnable>()

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        // 예약이 남은 짧은 알림은 지금 지운다 (예약을 없앴으니 남아 있으면 안 된다).
        val nm = getSystemService(NotificationManager::class.java)
        for (id in cancelers.keys) runCatching { nm.cancel(id) }
        cancelers.clear()
        scope.cancel()
        super.onDestroy()
    }

    private companion object {
        const val MAX_SEEN = 500
        const val ID_SMS = 9101
        const val ID_KAKAO = 9102
        const val ID_OTHER = 9103
        val PHONE_PACKAGES = setOf(
            "com.samsung.android.incallui",
            "com.samsung.android.dialer",
            "com.google.android.dialer",
            "com.android.server.telecom",
            "com.android.phone",
        )
    }
}
