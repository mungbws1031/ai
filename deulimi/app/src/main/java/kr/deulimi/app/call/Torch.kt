package kr.deulimi.app.call


import android.content.Context
import android.hardware.camera2.CameraAccessException
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.os.Handler
import android.os.Looper
import kr.deulimi.core.FlashTiming

/** 손전등 깜빡임. 메인 스레드에서 쓴다. 카메라가 쓰이는 중이면 조용히 건너뛴다. */
class Torch(context: Context) {
    private val manager = context.applicationContext.getSystemService(CameraManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private var cameraId: String? = null
    private var running = false
    private var on = false

    private val tick = object : Runnable {
        override fun run() {
            if (!running) return
            on = !on
            set(on)
            handler.postDelayed(this, if (on) FlashTiming.ON_MS else FlashTiming.OFF_MS)
        }
    }

    fun start() {
        if (running) return
        cameraId = findFlashCamera() ?: return
        running = true
        on = false
        handler.post(tick)
    }

    /** 우리가 켠 경우(또는 [restoreOff]가 true일 때)만 끈다. 사용자가 켠 손전등은 건드리지 않는다. */
    fun stop(restoreOff: Boolean = false) {
        val owned = running || restoreOff
        running = false
        handler.removeCallbacks(tick)
        on = false
        if (!owned) return
        if (cameraId == null) cameraId = findFlashCamera()
        set(false)
    }

    private fun findFlashCamera(): String? = try {
        manager.cameraIdList.firstOrNull {
            manager.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
        }
    } catch (_: CameraAccessException) {
        null
    }

    private fun set(value: Boolean) {
        val id = cameraId ?: return
        try {
            manager.setTorchMode(id, value)
        } catch (_: CameraAccessException) {
            // 다른 앱이 카메라를 쓰는 중. 계속 진행한다.
        } catch (_: IllegalArgumentException) {
        }
    }
}
