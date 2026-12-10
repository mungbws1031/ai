package kr.deulimi.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.collectAsState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.sp
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.app.ui.CaptionsScreen
import kr.deulimi.app.ui.HomeScreen
import kr.deulimi.app.ui.OnboardingScreen

object Routes {
    const val HOME = "home"
    const val ONBOARDING = "onboarding"
    const val CAPTIONS = "captions"
    const val CARDS = "cards"
    const val VIBRATION = "vibration"
    const val SAMSUNG = "samsung"
}

@Composable
fun AppNav(settings: SettingsRepo, openOnboarding: Boolean = false) {
    // null = 아직 읽는 중. 첫 실행이면 onboarding에서 시작한다.
    val doneFlow = remember(settings) { settings.onboardingDone.map<Boolean, Boolean?> { it } }
    val done by doneFlow.collectAsState(initial = null)
    val ready = done ?: return
    val nav = rememberNavController()
    val scope = rememberCoroutineScope()

    NavHost(nav, startDestination = if (ready && !openOnboarding) Routes.HOME else Routes.ONBOARDING) {
        composable(Routes.HOME) { HomeScreen(onNavigate = { nav.navigate(it) }) }
        composable(Routes.ONBOARDING) {
            OnboardingScreen(onDone = {
                scope.launch {
                    settings.setOnboardingDone()
                    nav.navigate(Routes.HOME) { popUpTo(0) }
                }
            })
        }
        composable(Routes.CAPTIONS) {
            CaptionsScreen(settings, onNeedPermission = { nav.navigate(Routes.ONBOARDING) })
        }
        // 아래 화면은 이후 작업에서 교체된다.
        for (r in listOf(Routes.CARDS, Routes.VIBRATION, Routes.SAMSUNG)) {
            composable(r) { Placeholder() }
        }
    }
}

@Composable
private fun Placeholder() {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text("준비 중", fontSize = 28.sp)
    }
}
