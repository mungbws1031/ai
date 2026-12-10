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
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.app.ui.CaptionsScreen
import kr.deulimi.app.ui.CardsScreen
import kr.deulimi.app.ui.HomeScreen
import kr.deulimi.app.ui.OnboardingScreen
import kr.deulimi.app.ui.VibrationScreen

object Routes {
    const val HOME = "home"
    const val ONBOARDING = "onboarding"
    const val ONBOARDING_PATTERN = "onboarding?focus={focus}"

    /** 모자란 권한 항목으로 바로 가는 온보딩 경로. */
    fun onboardingFor(key: String?) = if (key == null) ONBOARDING else "onboarding?focus=$key"
    const val CAPTIONS = "captions"
    const val CARDS = "cards"
    const val VIBRATION = "vibration"
    const val SAMSUNG = "samsung"
}

@Composable
fun AppNav(settings: SettingsRepo, openOnboarding: Boolean = false, focusKey: String? = null) {
    // null = 아직 읽는 중. 첫 실행이면 onboarding에서 시작한다.
    val doneFlow = remember(settings) { settings.onboardingDone.map<Boolean, Boolean?> { it } }
    val done by doneFlow.collectAsState(initial = null)
    val ready = done ?: return
    val nav = rememberNavController()
    val scope = rememberCoroutineScope()

    NavHost(nav, startDestination = if (ready && !openOnboarding) Routes.HOME else Routes.ONBOARDING_PATTERN) {
        composable(Routes.HOME) { HomeScreen(onNavigate = { nav.navigate(it) }) }
        composable(
            Routes.ONBOARDING_PATTERN,
            arguments = listOf(navArgument("focus") { type = NavType.StringType; nullable = true; defaultValue = null }),
        ) { entry ->
            // 처음 열 때(타일에서 온 경우)는 인텐트가 준 항목, 아니면 경로 인자.
            val focus = entry.arguments?.getString("focus") ?: focusKey
            OnboardingScreen(focusKey = focus, onDone = {
                scope.launch {
                    settings.setOnboardingDone()
                    nav.navigate(Routes.HOME) { popUpTo(0) }
                }
            })
        }
        composable(Routes.CAPTIONS) {
            CaptionsScreen(settings, onNeedPermission = { nav.navigate(Routes.onboardingFor(it)) })
        }
        composable(Routes.CARDS) { CardsScreen(settings) }
        composable(Routes.VIBRATION) { VibrationScreen(settings) }
        // 아래 화면은 이후 작업에서 교체된다.
        composable(Routes.SAMSUNG) { Placeholder() }
    }
}

@Composable
private fun Placeholder() {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text("준비 중", fontSize = 28.sp)
    }
}
