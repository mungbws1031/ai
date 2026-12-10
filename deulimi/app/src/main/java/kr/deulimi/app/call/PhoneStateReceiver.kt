package kr.deulimi.app.call

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import android.telephony.TelephonyManager
import kotlinx.coroutines.runBlocking
import kr.deulimi.core.CallState
import kr.deulimi.core.CallerLabel
import java.util.concurrent.Executors

/** 전화 상태 문자열을 [CallState]로. 모르는 값이나 null은 null. */
fun phoneStateOf(extra: String?): CallState? = when (extra) {
    "RINGING" -> CallState.RINGING
    "OFFHOOK" -> CallState.OFFHOOK
    "IDLE" -> CallState.IDLE
    else -> null
}

class PhoneStateReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return
        val state = phoneStateOf(intent.getStringExtra(TelephonyManager.EXTRA_STATE)) ?: return
        val app = context.applicationContext
        // 통화 기록 권한이 있으면 같은 상태가 두 번(번호 없이/번호와 함께) 온다. 번호 있는 쪽만 처리한다.
        val hasCallLog = app.checkSelfPermission(Manifest.permission.READ_CALL_LOG) == PackageManager.PERMISSION_GRANTED
        if (hasCallLog && !intent.hasExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)) return
        val number = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)

        val pending = goAsync()
        // 한 줄로 차례대로 처리해야 울림→끊김 순서가 뒤집히지 않는다.
        worker.execute {
            var keep = false
            try {
                keep = handle(app, state, number, pending)
            } finally {
                if (!keep) pending.finish()
            }
        }
    }

    /** @return true면 [pending]을 컨트롤러가 쥐고 있다(전화가 끝나거나 50초가 지나면 컨트롤러가 끝낸다). */
    private fun handle(app: Context, state: CallState, number: String?, pending: PendingResult): Boolean {
        var held = false
        val contact = if (state == CallState.RINGING) lookup(app, number) else null
        val label = CallerLabel.of(contact?.first, number)
        runCatching {
            if (state == CallState.RINGING) {
                // 포그라운드 서비스를 못 띄우면 수신기를 붙들고 있어 프로세스를 살려 둔다.
                if (!CallAlertController.start(app, label, contact?.second ?: false)) {
                    CallAlertController.hold(pending)
                    held = true
                }
            } else {
                CallAlertController.stop(app)
            }
        }
        runCatching {
            val missed = runBlocking { MissedCallStore.onState(app, state, label, System.currentTimeMillis()) }
            if (state == CallState.IDLE) MissedCallStore.updateNotification(app, missed)
        }
        return held
    }

    /** (이름, 즐겨찾기 여부). 권한이 없거나 못 찾으면 null. */
    private fun lookup(app: Context, number: String?): Pair<String?, Boolean>? {
        if (number.isNullOrBlank()) return null
        if (app.checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return null
        return try {
            val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
            app.contentResolver.query(
                uri,
                arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME, ContactsContract.PhoneLookup.STARRED),
                null, null, null,
            )?.use { c ->
                if (c.moveToFirst()) c.getString(0) to (c.getInt(1) == 1) else null
            }
        } catch (_: RuntimeException) {
            null
        }
    }

    private companion object {
        val worker = Executors.newSingleThreadExecutor()
    }
}
