package kr.deulimi.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** 흰 바탕·검정 굵은 글씨 전체 화면. 두 번 누르면 닫는다. 보이는 동안 화면이 꺼지지 않는다. */
@Composable
fun CardFullScreen(text: String, onClose: () -> Unit) {
    val view = LocalView.current
    DisposableEffect(view) {
        val old = view.keepScreenOn
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = old }
    }
    BackHandler(onBack = onClose)
    var flipped by remember { mutableStateOf(false) }

    Box(
        Modifier
            .fillMaxSize()
            .background(PaperColor)
            .pointerInput(Unit) { detectTapGestures(onDoubleTap = { onClose() }) },
    ) {
        BoxWithConstraints(
            Modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 96.dp)
                .graphicsLayer { rotationZ = if (flipped) 180f else 0f },
            contentAlignment = Alignment.Center,
        ) {
            // 글이 칸에 들어갈 때까지 96sp에서 28sp까지 줄인다.
            var sp by remember(text, maxWidth, maxHeight) { mutableIntStateOf(CARD_SP_MAX) }
            Text(
                text,
                fontSize = sp.sp,
                lineHeight = (sp * 1.25f).sp,
                fontWeight = FontWeight.Bold,
                color = InkColor,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
                onTextLayout = { r ->
                    if ((r.didOverflowHeight || r.didOverflowWidth) && sp > CARD_SP_MIN) {
                        sp = shrinkCardSp(sp)
                    }
                },
            )
        }
        BigButton(
            "↻ 뒤집기",
            onClick = { flipped = !flipped },
            modifier = Modifier.align(Alignment.BottomCenter).padding(16.dp),
        )
    }
}
