package kr.deulimi.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.core.PatternLibrary
import kotlin.concurrent.thread
import kr.deulimi.app.ui.DeulimiTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        val settings = SettingsRepo(applicationContext)
        setContent {
            DeulimiTheme {
                Surface(Modifier.fillMaxSize().safeDrawingPadding()) { AppNav(settings, openOnboarding = intent?.getBooleanExtra(EXTRA_OPEN_ONBOARDING, false) == true) }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        // 방해금지 접근을 방금 켰다면 전화 채널에 바로 적용되도록 채널을 갱신한다.
        val app = applicationContext
        // 자막이 꺼져 있는데 앱이 죽어서 남은 무음이 있으면 되돌린다.
        if (!kr.deulimi.app.caption.CaptionService.isRunning.value) {
            runCatching { kr.deulimi.app.caption.StreamMuter.restoreLeftover(app) }
        }
        thread(name = "deulimi-channels") {
            val patterns = runCatching { runBlocking { SettingsRepo(app).patternFor.first() } }
                .getOrDefault(PatternLibrary.defaults)
            runCatching { Channels.ensure(app, patterns) }
        }
    }

    companion object {
        const val EXTRA_OPEN_ONBOARDING = "open_onboarding"
    }
}
