package kr.deulimi.app.call

import android.content.ComponentCallbacks
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Handler
import android.os.Looper
import android.hardware.input.InputManager
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewTreeObserver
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
    private val sides = mutableListOf<View>()
    private var lit = false

    // 화면을 돌리면 옆 띠 높이를 다시 맞춘다.
    private val configCallback = object : ComponentCallbacks {
        override fun onConfigurationChanged(newConfig: Configuration) {
            val h = (windowManager.currentWindowMetrics.bounds.height() - 2 * stripPx()).coerceAtLeast(stripPx())
            sides.forEach { v ->
                runCatching {
                    val lp = v.layoutParams as WindowManager.LayoutParams
                    lp.height = h
                    windowManager.updateViewLayout(v, lp)
                }
            }
        }

        override fun onLowMemory() {}
    }

    private fun stripPx() = (24f * appContext.resources.displayMetrics.density).toInt()

    private val tick = object : Runnable {
        override fun run() {
            if (views.isEmpty()) return
            lit = !lit
            views.forEach { it.setBackgroundColor(if (lit) YELLOW else Color.TRANSPARENT) }
            handler.postDelayed(this, if (lit) FlashTiming.ON_MS else FlashTiming.OFF_MS)
        }
    }

    /**
     * @param onFirstDraw 첫 프레임(켜진 상태)이 실제로 그려진 뒤 한 번 불린다. 창이 눈에 보여야 백그라운드에서 서비스를 시작할 수 있다.
     * @return 창을 하나도 못 띄웠으면 false (이때 [onFirstDraw]는 불리지 않는다).
     */
    fun show(onFirstDraw: () -> Unit): Boolean {
        if (views.isNotEmpty()) return true
        if (!Settings.canDrawOverlays(appContext)) return false
        val max = appContext.getSystemService(InputManager::class.java).maximumObscuringOpacityForTouch
        val alpha = minOf(0.8f, max)
        val px = (24f * appContext.resources.displayMetrics.density).toInt()
        val full = WindowManager.LayoutParams.MATCH_PARENT
        // 옆 띠는 위·아래 띠 사이만 채워서 모서리에 창이 두 겹이 되지 않게 한다 (겹치면 투명도가 합쳐져 모서리 터치가 막힌다).
        val sideHeight = (windowManager.currentWindowMetrics.bounds.height() - 2 * px).coerceAtLeast(px)
        // (가로, 세로, 붙는 쪽)
        val strips = listOf(
            Triple(full, px, Gravity.TOP),
            Triple(full, px, Gravity.BOTTOM),
            Triple(px, sideHeight, Gravity.START or Gravity.CENTER_VERTICAL),
            Triple(px, sideHeight, Gravity.END or Gravity.CENTER_VERTICAL),
        )
        for ((w, h, gravity) in strips) {
            val v = View(appContext)
            v.setBackgroundColor(YELLOW) // 첫 프레임은 켠 상태
            val lp = WindowManager.LayoutParams(
                w, h,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT,
            )
            lp.gravity = gravity
            lp.fitInsetsTypes = 0
            lp.fitInsetsSides = 0
            lp.alpha = alpha
            try {
                windowManager.addView(v, lp)
                views.add(v)
                if (w == px) sides.add(v)
            } catch (_: RuntimeException) {
            }
        }
        val first = views.firstOrNull() ?: return false
        appContext.registerComponentCallbacks(configCallback)
        lit = true
        handler.postDelayed(tick, FlashTiming.ON_MS)
        first.viewTreeObserver.addOnDrawListener(object : ViewTreeObserver.OnDrawListener {
            private var done = false
            override fun onDraw() {
                if (done) return
                done = true
                // 그리는 도중에는 리스너를 못 지우므로 다음 메시지에서 지우고 알린다.
                handler.post {
                    if (first.viewTreeObserver.isAlive) first.viewTreeObserver.removeOnDrawListener(this)
                    onFirstDraw()
                }
            }
        })
        return true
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
        sides.clear()
        runCatching { appContext.unregisterComponentCallbacks(configCallback) }
    }

    private companion object {
        val YELLOW = Color.parseColor("#FFD600")
    }
}
