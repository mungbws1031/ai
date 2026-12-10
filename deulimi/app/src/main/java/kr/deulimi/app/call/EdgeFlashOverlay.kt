package kr.deulimi.app.call

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Handler
import android.os.Looper
import android.hardware.input.InputManager
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import kr.deulimi.core.FlashTiming

/**
 * 화면 가장자리 24dp 테두리를 밝은 노랑(#FFD600)과 투명으로 번갈아 보여 준다.
 * 위·아래·왼쪽·오른쪽 띠 창 네 개로 나누어 화면 가운데는 어떤 창도 덮지 않고, 창 투명도는
 * 시스템이 터치를 막지 않는 최대치(maximumObscuringOpacityForTouch) 이하로 둔다.
 * 그래서 삼성 전화 화면의 받기·거절 버튼이 그대로 눌린다. 메인 스레드에서 쓴다.
 * "다른 앱 위에 표시" 권한이 없으면 아무것도 하지 않는다.
 */
class EdgeFlashOverlay(context: Context) {
    private val appContext = context.applicationContext
    private val windowManager = appContext.getSystemService(WindowManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private val views = mutableListOf<View>()
    private var lit = false

    private val tick = object : Runnable {
        override fun run() {
            if (views.isEmpty()) return
            lit = !lit
            views.forEach { it.setBackgroundColor(if (lit) YELLOW else Color.TRANSPARENT) }
            handler.postDelayed(this, if (lit) FlashTiming.ON_MS else FlashTiming.OFF_MS)
        }
    }

    fun show() {
        if (views.isNotEmpty()) return
        if (!Settings.canDrawOverlays(appContext)) return
        val max = appContext.getSystemService(InputManager::class.java).maximumObscuringOpacityForTouch
        val alpha = minOf(0.8f, max)
        val px = (24f * appContext.resources.displayMetrics.density).toInt()
        val full = WindowManager.LayoutParams.MATCH_PARENT
        // (가로, 세로, 붙는 쪽)
        val strips = listOf(
            Triple(full, px, Gravity.TOP),
            Triple(full, px, Gravity.BOTTOM),
            Triple(px, full, Gravity.START),
            Triple(px, full, Gravity.END),
        )
        for ((w, h, gravity) in strips) {
            val v = View(appContext)
            v.setBackgroundColor(Color.TRANSPARENT)
            val lp = WindowManager.LayoutParams(
                w, h,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT,
            )
            lp.gravity = gravity
            lp.alpha = alpha
            try {
                windowManager.addView(v, lp)
                views.add(v)
            } catch (_: RuntimeException) {
            }
        }
        lit = false
        if (views.isNotEmpty()) handler.post(tick)
    }

    fun hide() {
        handler.removeCallbacks(tick)
        views.forEach { v ->
            try {
                windowManager.removeView(v)
            } catch (_: RuntimeException) {
            }
        }
        views.clear()
    }

    private companion object {
        val YELLOW = Color.parseColor("#FFD600")
    }
}
