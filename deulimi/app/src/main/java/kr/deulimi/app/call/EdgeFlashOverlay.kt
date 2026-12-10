package kr.deulimi.app.call

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PixelFormat
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import kr.deulimi.core.FlashTiming

/**
 * 화면 가장자리 24dp 테두리를 밝은 노랑(#FFD600)과 투명으로 번갈아 보여 준다.
 * 터치를 통과시키고 포커스를 가져가지 않아 전화 화면을 가리지 않는다. 메인 스레드에서 쓴다.
 * "다른 앱 위에 표시" 권한이 없으면 아무것도 하지 않는다.
 */
class EdgeFlashOverlay(context: Context) {
    private val appContext = context.applicationContext
    private val windowManager = appContext.getSystemService(WindowManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private var view: FrameView? = null
    private var lit = false

    private val tick = object : Runnable {
        override fun run() {
            val v = view ?: return
            lit = !lit
            v.lit = lit
            v.invalidate()
            handler.postDelayed(this, if (lit) FlashTiming.ON_MS else FlashTiming.OFF_MS)
        }
    }

    fun show() {
        if (view != null) return
        if (!Settings.canDrawOverlays(appContext)) return
        val v = FrameView(appContext)
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        )
        try {
            windowManager.addView(v, lp)
        } catch (_: RuntimeException) {
            return
        }
        view = v
        lit = false
        handler.post(tick)
    }

    fun hide() {
        handler.removeCallbacks(tick)
        val v = view ?: return
        view = null
        try {
            windowManager.removeView(v)
        } catch (_: RuntimeException) {
        }
    }

    private class FrameView(context: Context) : View(context) {
        var lit = false
        private val thickness = 24f * context.resources.displayMetrics.density
        private val paint = Paint().apply {
            style = Paint.Style.STROKE
            color = Color.parseColor("#FFD600")
            strokeWidth = thickness * 2 // 화면 가장자리에 걸쳐 그리면 안쪽 절반만 보인다.
        }

        override fun onDraw(canvas: Canvas) {
            if (!lit) return
            canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), paint)
        }
    }
}
