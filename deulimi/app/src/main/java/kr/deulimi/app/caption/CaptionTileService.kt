package kr.deulimi.app.caption

import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

/** 빠른 설정 "자막" 타일. 꺼져 있으면 투명 화면으로 서비스를 켜고, 켜져 있으면 바로 끈다. */
class CaptionTileService : TileService() {
    private var job: Job? = null
    private val scope = CoroutineScope(Dispatchers.Default)
    private val main = Handler(Looper.getMainLooper())

    // 타일 갱신은 메인 스레드에서 한다.
    override fun onStartListening() {
        super.onStartListening()
        refresh(CaptionService.isRunning.value)
        job = scope.launch { CaptionService.isRunning.collect { on -> main.post { refresh(on) } } }
    }

    override fun onStopListening() {
        job?.cancel()
        job = null
        super.onStopListening()
    }

    private fun refresh(on: Boolean) {
        val tile = qsTile ?: return
        tile.state = if (on) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.label = "자막"
        tile.updateTile()
    }

    override fun onClick() {
        if (CaptionService.isRunning.value) {
            CaptionService.stop(this)
            return
        }
        val intent = Intent(this, TileLaunchActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (Build.VERSION.SDK_INT >= 34) {
            val pi = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            startActivityAndCollapse(pi)
        } else {
            @Suppress("DEPRECATION")
            startActivityAndCollapse(intent)
        }
    }
}
