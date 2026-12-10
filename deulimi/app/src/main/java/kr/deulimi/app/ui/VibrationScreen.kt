package kr.deulimi.app.ui

import android.content.Context
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.VibratorManager
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kr.deulimi.app.Channels
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.core.PatternLibrary
import kr.deulimi.core.Situation
import kr.deulimi.core.VibePattern
import kr.deulimi.core.label

/** "▶ 시험": 무음·방해금지에서도 실제로 떨리도록 전화 알림과 같은 알람 속성으로 한 번 울린다. */
private fun preview(context: Context, p: VibePattern) {
    runCatching {
        val v = context.getSystemService(VibratorManager::class.java).defaultVibrator
        v.cancel()
        v.vibrate(
            VibrationEffect.createWaveform(p.timings.toLongArray(), -1),
            VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM),
        )
    }
}

/** 상황별 진동 패턴 설정. 바꾸면 채널 버전을 올려 다시 만든다. */
@Composable
fun VibrationScreen(settings: SettingsRepo) {
    val context = LocalContext.current
    val patterns by settings.patternFor.collectAsState(initial = PatternLibrary.defaults)
    val scope = rememberCoroutineScope()
    var picking by remember { mutableStateOf<Situation?>(null) }

    // 저장은 화면을 벗어나도 끝까지 한다 (패턴 저장 → 채널 버전 올리기 → 채널 다시 만들기가 중간에 끊기지 않게).
    // 실패해도 앱이 꺼지지 않게 감싼다. 다시 저장하면 고쳐진다.
    fun save(s: Situation, id: String) {
        val app = context.applicationContext
        scope.launch {
            withContext(NonCancellable + Dispatchers.IO) {
                runCatching {
                    settings.setPattern(s, id)
                    val v = settings.bumpChannelVersion()
                    val current = settings.patternFor.first()
                    Channels.ensure(app, current, v)
                }
            }
        }
    }

    Column(
        Modifier.verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text("진동 설정", fontSize = 28.sp, fontWeight = FontWeight.Bold)
        for (s in Situation.values()) {
            val p = PatternLibrary.byId(patterns[s] ?: PatternLibrary.defaults.getValue(s))
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text(s.label, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text(p.label, fontSize = 20.sp)
                }
                BigButton("바꾸기", onClick = { picking = s })
            }
        }
        Text(
            "문자·카톡 앱의 기본 진동이 같이 울리면, 설정 → 알림 → 해당 앱에서 진동을 꺼 주세요.",
            fontSize = 20.sp,
        )
    }

    val target = picking
    if (target != null) {
        val currentId = patterns[target]
        AlertDialog(
            onDismissRequest = { picking = null },
            title = { Text("${target.label} 진동", fontSize = 24.sp, fontWeight = FontWeight.Bold) },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (pat in PatternLibrary.all) {
                        Row(
                            Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            TextButton(
                                onClick = { save(target, pat.id); picking = null },
                                modifier = Modifier.weight(1f).heightIn(min = 64.dp),
                            ) {
                                Text(
                                    (if (pat.id == currentId) "✓ " else "") + pat.label,
                                    fontSize = 22.sp,
                                    fontWeight = if (pat.id == currentId) FontWeight.Bold else FontWeight.Normal,
                                )
                            }
                            TextButton(
                                onClick = { preview(context, pat) },
                                modifier = Modifier.heightIn(min = 64.dp),
                            ) { Text("▶ 시험", fontSize = 20.sp) }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { picking = null }, modifier = Modifier.heightIn(min = 64.dp)) {
                    Text("닫기", fontSize = 22.sp)
                }
            },
        )
    }
}
