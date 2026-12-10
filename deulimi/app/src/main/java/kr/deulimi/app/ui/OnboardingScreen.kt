package kr.deulimi.app.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import kotlinx.coroutines.delay
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.core.app.ActivityCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import kr.deulimi.app.Permissions

@Composable
fun OnboardingScreen(onDone: () -> Unit, focusKey: String? = null) {
    val context = LocalContext.current
    var tick by remember { mutableIntStateOf(0) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { tick++ }
    val items = remember(tick) { Permissions.status(context) }
    var requested by remember { mutableStateOf<kr.deulimi.app.PermissionItem?>(null) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val item = requested
        requested = null
        val perm = item?.runtimePermission
        val activity = context.findActivity()
        // 영구 거부면 시스템 창이 더 이상 뜨지 않으므로 앱 정보 화면으로 보낸다.
        if (!granted && item != null && perm != null && activity != null &&
            !ActivityCompat.shouldShowRequestPermissionRationale(activity, perm)
        ) {
            item.openSettings(context)
        }
        tick++
    }

    val scroll = rememberScrollState()
    val tops = remember { mutableMapOf<String, Int>() }
    // 모자란 항목이 있으면 그 줄이 보이게 내린다.
    LaunchedEffect(focusKey) {
        if (focusKey != null) {
            delay(200)
            tops[focusKey]?.let { scroll.animateScrollTo(it) }
        }
    }

    Column(
        Modifier.verticalScroll(scroll).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            "자막을 만들 때 말소리가 구글·삼성 음성인식 서버를 거칩니다. 대화 내용은 이 앱에 저장하지 않아요.",
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(WarnBg).padding(12.dp),
        )
        Text("처음 한 번만 켜 주세요", style = MaterialTheme.typography.titleLarge)
        Text(
            "아래 항목을 하나씩 눌러서 허용해 주세요. 허용하면 ✅ 로 바뀌어요.",
            style = MaterialTheme.typography.bodyLarge,
        )
        items.forEach { item ->
            Row(
                Modifier.fillMaxWidth()
                    .onGloballyPositioned { tops[item.key] = it.positionInParent().y.toInt() }
                    .then(if (item.key == focusKey && !item.granted) Modifier.background(WarnBg) else Modifier),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(
                    (if (item.granted) "✅ " else "⬜ ") + item.title,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold,
                    color = InkColor,
                    modifier = Modifier.weight(1f).heightIn(min = 64.dp).padding(top = 16.dp),
                )
                if (!item.granted) {
                    BigButton("켜기", onClick = {
                        val perm = item.runtimePermission
                        if (perm != null) { requested = item; launcher.launch(perm) } else item.openSettings(context)
                    })
                }
            }
        }
        BigButton("완료", onClick = onDone, modifier = Modifier.fillMaxWidth())
    }
}

private fun Context.findActivity(): Activity? {
    var c: Context? = this
    while (c is ContextWrapper) {
        if (c is Activity) return c
        c = c.baseContext
    }
    return null
}
