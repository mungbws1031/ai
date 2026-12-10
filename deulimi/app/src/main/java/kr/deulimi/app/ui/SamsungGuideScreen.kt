package kr.deulimi.app.ui

import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private class GuideCard(val title: String, val path: String)

private val cards = listOf(
    GuideCard("통화 실시간 자막", "설정 → 접근성 → 청각 보조 → 실시간 자막"),
    GuideCard("소리 알림 — 초인종·아기 울음", "설정 → 접근성 → 청각 보조 → 소리 알림"),
    GuideCard("알림 플래시", "설정 → 접근성 → 청각 보조 → 고급 설정 → 플래시 알림"),
)

private fun openAccessibility(context: Context) {
    runCatching {
        context.startActivity(
            Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
    }
}

/** 삼성 폰에 이미 들어 있는 청각 보조 기능 안내. 접근성 첫 화면까지만 열어 준다. */
@Composable
fun SamsungGuideScreen() {
    val context = LocalContext.current
    Column(
        Modifier.verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text("삼성 기능 안내", fontSize = 28.sp, fontWeight = FontWeight.Bold)
        Text(
            "갤럭시 폰에는 소리를 눈으로 알려 주는 기능이 이미 들어 있어요. " +
                "아래 순서대로 찾아 켜 보세요. 폰 기종마다 메뉴 이름이 조금 다를 수 있어요.",
            fontSize = 20.sp,
        )
        for (c in cards) {
            Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(c.title, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                Text(c.path, fontSize = 20.sp)
                BigButton("설정 열기", onClick = { openAccessibility(context) }, modifier = Modifier.fillMaxWidth())
            }
        }
        Text("설정 열기를 누르면 접근성 화면이 열려요. 거기서 위 순서대로 찾아 들어가세요.", fontSize = 20.sp)
    }
}
