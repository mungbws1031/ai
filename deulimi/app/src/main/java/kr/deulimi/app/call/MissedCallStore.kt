package kr.deulimi.app.call

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kr.deulimi.app.Channels
import kr.deulimi.app.MainActivity
import kr.deulimi.core.CallState
import kr.deulimi.core.MissedCall
import kr.deulimi.core.MissedCallTracker
import kr.deulimi.core.TrackerSnapshot
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val Context.missedStore by preferencesDataStore(name = "deulimi_missed")

/** 부재중 전화 목록. [MissedCallTracker]의 상태를 DataStore에 JSON으로 저장해 프로세스가 죽어도 이어 간다. */
object MissedCallStore {
    private const val NOTIFICATION_ID = 6002
    private val key = stringPreferencesKey("tracker_json")

    /** 상태 변화를 기록하고 현재 부재중 목록을 돌려준다. */
    suspend fun onState(context: Context, state: CallState, label: String, nowMillis: Long): List<MissedCall> {
        var result = emptyList<MissedCall>()
        context.applicationContext.missedStore.edit { p ->
            val tracker = MissedCallTracker(decode(p[key]))
            tracker.onState(state, label, nowMillis)
            p[key] = encode(tracker.snapshot())
            result = tracker.missed
        }
        return result
    }

    /** 부재중 목록을 확인 처리하고 지속 알림을 지운다. */
    suspend fun acknowledge(context: Context) {
        context.applicationContext.missedStore.edit { p ->
            val tracker = MissedCallTracker(decode(p[key]))
            tracker.acknowledge()
            p[key] = encode(tracker.snapshot())
        }
        updateNotification(context, emptyList())
    }

    fun missed(context: Context): Flow<List<MissedCall>> =
        context.applicationContext.missedStore.data.map { decode(it[key]).missed }

    /** 부재중이 있으면 지속 알림 하나를 띄우고(누르면 앱 열림), 없으면 지운다. */
    fun updateNotification(context: Context, missed: List<MissedCall>) {
        val app = context.applicationContext
        val nm = app.getSystemService(NotificationManager::class.java)
        val last = missed.lastOrNull()
        if (last == null) {
            nm.cancel(NOTIFICATION_ID)
            return
        }
        val open = PendingIntent.getActivity(
            app, 0,
            Intent(app, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val n = Notification.Builder(app, Channels.MISSED)
            .setSmallIcon(android.R.drawable.sym_call_missed)
            .setContentTitle(missedBannerText(missed.size, last.label, last.atMillis))
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_MISSED_CALL)
            .build()
        nm.notify(NOTIFICATION_ID, n)
    }

    internal fun encode(s: TrackerSnapshot): String = buildJsonObject {
        putJsonArray("missed") {
            s.missed.forEach { add(buildJsonObject { put("label", it.label); put("at", it.atMillis) }) }
        }
        put("lastState", s.lastState?.name)
        put("ringing", s.ringing)
        put("answered", s.answered)
        put("ringLabel", s.ringLabel)
        put("ringAt", s.ringAt)
    }.toString()

    internal fun decode(json: String?): TrackerSnapshot {
        if (json.isNullOrBlank()) return TrackerSnapshot()
        return try {
            val o: JsonObject = Json.parseToJsonElement(json).jsonObject
            TrackerSnapshot(
                missed = (o["missed"] as? JsonArray).orEmpty().map {
                    val m = it.jsonObject
                    MissedCall(m.getValue("label").jsonPrimitive.content, m.getValue("at").jsonPrimitive.content.toLong())
                },
                lastState = (o["lastState"] as? JsonPrimitive)?.contentOrNull?.let { n ->
                    CallState.values().firstOrNull { it.name == n }
                },
                ringing = (o["ringing"] as? JsonPrimitive)?.booleanOrNull ?: false,
                answered = (o["answered"] as? JsonPrimitive)?.booleanOrNull ?: false,
                ringLabel = (o["ringLabel"] as? JsonPrimitive)?.contentOrNull ?: "",
                ringAt = (o["ringAt"] as? JsonPrimitive)?.longOrNull ?: 0L,
            )
        } catch (_: Exception) {
            TrackerSnapshot()
        }
    }
}

/** 홈 배너·알림 문구: "부재중 전화 N건 — {label} {HH:mm}" (가장 최근 건). */
fun missedBannerText(count: Int, label: String, atMillis: Long): String {
    val time = SimpleDateFormat("HH:mm", Locale.KOREA).format(Date(atMillis))
    return "부재중 전화 ${count}건 — $label $time"
}
