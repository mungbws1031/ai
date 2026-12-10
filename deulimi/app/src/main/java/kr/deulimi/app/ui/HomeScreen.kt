package kr.deulimi.app.ui

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.compose.ui.semantics.Role
import kr.deulimi.app.Permissions
import kr.deulimi.app.Routes

@Composable
fun HomeScreen(onNavigate: (String) -> Unit) {
    val context: Context = LocalContext.current
    var tick by remember { mutableIntStateOf(0) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { tick++ }
    val on = remember(tick) { Permissions.callAlertOn(Permissions.status(context)) }

    Column(
        Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            text = if (on) "전화 알림 켜짐 ✅" else "전화 알림 꺼짐 ⚠️ (눌러서 고치기)",
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
            color = InkColor,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(if (on) OkBg else WarnBg)
                .clickable(role = Role.Button) { onNavigate(Routes.ONBOARDING) }
                .heightIn(min = 64.dp)
                .padding(16.dp),
        )
        Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            HomeTile("자막", Routes.CAPTIONS, onNavigate, Modifier.weight(1f))
            HomeTile("필담 카드", Routes.CARDS, onNavigate, Modifier.weight(1f))
        }
        Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            HomeTile("진동 고르기", Routes.VIBRATION, onNavigate, Modifier.weight(1f))
            HomeTile("삼성 폰 설정", Routes.SAMSUNG, onNavigate, Modifier.weight(1f))
        }
    }
}

@Composable
private fun HomeTile(label: String, route: String, onNavigate: (String) -> Unit, modifier: Modifier) {
    Button(
        onClick = { onNavigate(route) },
        modifier = modifier.fillMaxSize().heightIn(min = 64.dp),
        shape = RoundedCornerShape(20.dp),
        colors = ButtonDefaults.buttonColors(containerColor = PrimaryColor, contentColor = Color.White),
    ) {
        Text(label, fontSize = 26.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
    }
}
