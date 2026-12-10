package kr.deulimi.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import kr.deulimi.app.caption.CaptionService
import kr.deulimi.app.caption.StartResult
import kr.deulimi.app.data.SettingsRepo

/** 자막 켜기/끄기 화면. 권한이 모자라면 처음 설정 화면으로 보낸다. */
@Composable
fun CaptionsScreen(settings: SettingsRepo, onNeedPermission: () -> Unit) {
    val context = LocalContext.current
    val on by CaptionService.isRunning.collectAsState()
    val sp by settings.captionTextSp.collectAsState(initial = 28)
    val scope = rememberCoroutineScope()

    Column(
        Modifier.verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Button(
            onClick = {
                if (on) {
                    CaptionService.stop(context)
                } else if (CaptionService.start(context) == StartResult.NEED_PERMISSION) {
                    onNeedPermission()
                }
            },
            modifier = Modifier.fillMaxWidth().heightIn(min = 96.dp),
            shape = RoundedCornerShape(20.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = if (on) Color(0xFFB00020) else PrimaryColor,
                contentColor = Color.White,
            ),
        ) {
            Text(if (on) "자막 끄기" else "자막 켜기", fontSize = 30.sp, fontWeight = FontWeight.Bold)
        }
        Text(
            if (on) "자막이 켜져 있어요. 다른 앱 위에 자막 창이 떠요." else "켜면 말하는 소리가 큰 글씨로 떠요.",
            fontSize = 22.sp,
            color = InkColor,
        )
        Text("글씨 크기: ${sp}sp", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = InkColor)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            BigButton("A-", onClick = { scope.launch { settings.setCaptionTextSp(sp - 4) } }, modifier = Modifier.weight(1f))
            BigButton("A+", onClick = { scope.launch { settings.setCaptionTextSp(sp + 4) } }, modifier = Modifier.weight(1f))
        }
        Text(
            "소리는 음성인식 서버로 가요. 대화 내용은 이 앱에 저장하지 않아요.",
            fontSize = 20.sp,
            fontWeight = FontWeight.Bold,
            color = InkColor,
            textAlign = TextAlign.Start,
            modifier = Modifier.fillMaxWidth().padding(top = 8.dp).then(Modifier),
        )
    }
}
