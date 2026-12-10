package kr.deulimi.app.ui

import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// 글자 대비 7:1 이상: 흰 바탕 + #111111 글씨, 진한 남색 버튼 + 흰 글씨.
val InkColor = Color(0xFF111111)
val PaperColor = Color(0xFFFFFFFF)
val PrimaryColor = Color(0xFF0B3D91)
val OkBg = Color(0xFFD7F2DD)
val WarnBg = Color(0xFFFFE9A8)

private val Colors = lightColorScheme(
    primary = PrimaryColor, onPrimary = Color.White,
    background = PaperColor, onBackground = InkColor,
    surface = PaperColor, onSurface = InkColor,
)

private val Type = Typography(
    bodyLarge = TextStyle(fontSize = 20.sp, lineHeight = 30.sp, color = InkColor),
    bodyMedium = TextStyle(fontSize = 20.sp, lineHeight = 30.sp, color = InkColor),
    titleLarge = TextStyle(fontSize = 28.sp, lineHeight = 36.sp, fontWeight = FontWeight.Bold, color = InkColor),
    labelLarge = TextStyle(fontSize = 22.sp, fontWeight = FontWeight.Bold),
)

@Composable
fun DeulimiTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = Colors, typography = Type, content = content)
}

/** 높이 64dp 이상의 큰 버튼. */
@Composable
fun BigButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Button(
        onClick = onClick,
        modifier = modifier.heightIn(min = 64.dp),
        shape = RoundedCornerShape(16.dp),
        colors = ButtonDefaults.buttonColors(containerColor = PrimaryColor, contentColor = Color.White),
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}
