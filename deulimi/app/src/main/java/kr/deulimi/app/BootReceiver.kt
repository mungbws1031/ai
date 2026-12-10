package kr.deulimi.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.core.PatternLibrary
import kotlin.concurrent.thread

/** 부팅 후 알림 채널만 다시 만든다. 전화 감지는 매니페스트 수신기라 따로 켤 것이 없다. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        val app = context.applicationContext
        val pending = goAsync()
        thread(name = "deulimi-boot") {
            try {
                val patterns = runCatching { runBlocking { SettingsRepo(app).patternFor.first() } }
                    .getOrDefault(PatternLibrary.defaults)
                Channels.ensure(app, patterns)
            } finally {
                pending.finish()
            }
        }
    }
}
