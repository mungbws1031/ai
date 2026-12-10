package kr.deulimi.app.caption

import android.content.ComponentCallbacks
import android.content.Context
import android.content.res.Configuration
import android.hardware.display.DisplayManager
import android.view.Display
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.hardware.input.InputManager
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import kr.deulimi.app.data.CAPTION_SP_MAX
import kr.deulimi.app.data.CAPTION_SP_MIN
import kr.deulimi.app.data.clampCaptionSp

/**
 * 다른 앱 위에 뜨는 자막 창. 메인 스레드에서 쓴다.
 * 창은 내용만큼만 차지해서(높이 WRAP_CONTENT) 자기 영역 밖의 터치는 아래 앱으로 간다.
 * 상단줄: "● 듣는 중  A-  A+  ─  ✕". 끌어서 옮기고, ─를 누르면 64dp 동그라미로 줄어든다(누르면 복원).
 * [onSizeChange]는 A-/A+로 글씨 크기가 바뀔 때, [onClose]는 ✕를 눌렀을 때 불린다.
 * 통화 중에는 [setPaused]로 화면 맨 위의 작은 "⏸ 통화 중 — 쉬는 중" 표시로 줄이고 터치를 통과시킨다
 * (삼성 전화 화면의 받기·거절 버튼을 가리지 않게). 통화가 끝나면 원래 자리·크기로 돌아온다.
 */
class CaptionOverlay(
    context: Context,
    textSp: Int,
    private val onSizeChange: (Int) -> Unit = {},
    private val onClose: () -> Unit = {},
) {
    // 오버레이 전용 창 컨텍스트: 화면 크기·밀도·회전이 이 창 기준으로 맞는다.
    private val ctx: Context = run {
        val app = context.applicationContext
        val display = app.getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY)
        app.createDisplayContext(display)
            .createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null)
    }
    private val wm = ctx.getSystemService(WindowManager::class.java)
    private val density = ctx.resources.displayMetrics.density
    private var sp = clampCaptionSp(textSp)
    private var lastLines: List<String> = emptyList()
    private var lastPartial = ""
    private var minimized = false
    private var shown = false
    private var paused = false

    // 쉬기 전의 창 자리·크기. 쉬는 동안만 쓴다.
    private var savedX = 0
    private var savedY = 0

    private fun dp(v: Int) = (v * density).toInt()
    private fun screenW() = wm.currentWindowMetrics.bounds.width()
    private fun screenH() = wm.currentWindowMetrics.bounds.height()

    private val body = TextView(ctx).apply {
        setTextColor(WHITE)
        setPadding(dp(12), dp(4), dp(12), dp(12))
        setLineSpacing(0f, 1.1f)
    }

    // 높이를 화면의 절반까지로 제한하는 스크롤 영역. 새 글이 오면 맨 아래로 내린다.
    private val scroll = object : ScrollView(ctx) {
        override fun onMeasure(w: Int, h: Int) {
            super.onMeasure(w, MeasureSpec.makeMeasureSpec(screenH() / 2, MeasureSpec.AT_MOST))
        }
    }.apply {
        isVerticalScrollBarEnabled = false
        addView(body, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    }

    private fun button(label: String, onClick: () -> Unit) = TextView(ctx).apply {
        text = label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
        setTextColor(WHITE)
        gravity = Gravity.CENTER
        minWidth = dp(64)
        minHeight = dp(64)
        contentDescription = label
        setOnClickListener { onClick() }
    }

    private val expanded: LinearLayout = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        val header = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            val title = TextView(ctx).apply {
                text = "● 듣는 중"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                setTextColor(WHITE)
                gravity = Gravity.CENTER_VERTICAL
                maxLines = 1
                setPadding(dp(12), 0, 0, 0)
            }
            // 끌어서 옮기기는 상단줄에만 건다. 자막 기록은 손으로 넘겨 볼 수 있다.
            setOnTouchListener(dragListener(null))
            addView(title, LinearLayout.LayoutParams(0, dp(64), 1f))
            addView(button("A-") { changeSize(-4) })
            addView(button("A+") { changeSize(+4) })
            addView(button("─") { setMinimized(true) })
            addView(button("✕") { onClose() })
        }
        addView(header, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    }

    private val mini: TextView = TextView(ctx).apply {
        text = "●"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 28f)
        setTextColor(WHITE)
        gravity = Gravity.CENTER
        visibility = View.GONE
        contentDescription = "자막 펼치기"
        setOnTouchListener(dragListener { setMinimized(false) })
    }

    // 통화 중 표시. 터치를 받지 않는다.
    private val pausedLabel: TextView = TextView(ctx).apply {
        text = PAUSED_TEXT
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
        setTextColor(WHITE)
        gravity = Gravity.CENTER
        maxLines = 1
        setPadding(dp(16), 0, dp(16), 0)
        visibility = View.GONE
        contentDescription = PAUSED_TEXT
    }

    private val root: FrameLayout = FrameLayout(ctx).apply {
        addView(expanded, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        addView(mini, FrameLayout.LayoutParams(dp(64), dp(64)))
        addView(pausedLabel, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(64)))
        applyBackground(this)
    }

    private val params: WindowManager.LayoutParams = WindowManager.LayoutParams(
        0,
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
        PixelFormat.TRANSLUCENT,
    ).apply {
        gravity = Gravity.TOP or Gravity.START
        width = expandedWidth()
        x = (screenW() - width) / 2
        y = dp(96)
    }

    private fun expandedWidth() = (screenW() * 0.94f).toInt()

    private fun applyBackground(v: View) {
        v.background = GradientDrawable().apply {
            setColor(BG) // #111111, 불투명도 95%
            cornerRadius = if (minimized) dp(32).toFloat() else dp(16).toFloat()
        }
    }

    /** 창을 화면에 붙인다. 이미 붙어 있으면 아무것도 안 한다. 권한이 없으면 예외가 난다. */
    fun show() {
        if (shown) return
        wm.addView(root, params)
        shown = true
        ctx.registerComponentCallbacks(configCallback)
        render(lastLines, lastPartial)
    }

    fun render(lines: List<String>, partial: String) {
        lastLines = lines
        lastPartial = partial
        body.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp.toFloat())
        val sb = SpannableStringBuilder()
        for (line in lines) {
            if (sb.isNotEmpty()) sb.append('\n')
            sb.append(line)
        }
        if (partial.isNotEmpty()) {
            if (sb.isNotEmpty()) sb.append('\n')
            val start = sb.length
            sb.append(partial)
            sb.setSpan(ForegroundColorSpan(GRAY), start, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        body.text = if (sb.isEmpty()) "말씀을 기다리고 있어요" else sb
        body.setTextColor(WHITE)
        if (sb.isEmpty()) body.setTextColor(GRAY)
        scroll.post { scroll.fullScroll(View.FOCUS_DOWN) }
    }

    fun hide() {
        if (!shown) return
        shown = false
        runCatching { ctx.unregisterComponentCallbacks(configCallback) }
        runCatching { wm.removeView(root) }
    }

    /** 설정 화면 등 밖에서 글씨 크기가 바뀌었을 때. */
    fun setTextSp(value: Int) {
        val v = clampCaptionSp(value)
        if (v == sp) return
        sp = v
        render(lastLines, lastPartial)
    }

    // 화면을 돌리면 너비를 다시 맞추고 화면 안으로 옮긴다.
    private val configCallback = object : ComponentCallbacks {
        override fun onConfigurationChanged(newConfig: Configuration) {
            root.post {
                if (!shown || paused) return@post
                params.width = if (minimized) dp(64) else expandedWidth()
                clampToScreen()
            }
        }
        override fun onLowMemory() {}
    }

    private fun clampToScreen() {
        val h = if (root.height > 0) root.height else dp(64)
        params.x = params.x.coerceIn(0, (screenW() - params.width).coerceAtLeast(0))
        params.y = params.y.coerceIn(0, (screenH() - h).coerceAtLeast(0))
        if (shown) runCatching { wm.updateViewLayout(root, params) }
    }

    private fun changeSize(delta: Int) {
        val next = (sp + delta).coerceIn(CAPTION_SP_MIN, CAPTION_SP_MAX)
        if (next == sp) return
        sp = next
        render(lastLines, lastPartial)
        onSizeChange(sp)
    }

    private fun setMinimized(value: Boolean) {
        minimized = value
        if (paused) return // 쉬는 동안은 모양을 바꾸지 않는다 (통화가 끝나면 이 값으로 돌아온다)
        expanded.visibility = if (value) View.GONE else View.VISIBLE
        mini.visibility = if (value) View.VISIBLE else View.GONE
        applyBackground(root)
        params.width = if (value) dp(64) else expandedWidth()
        params.height = if (value) dp(64) else WindowManager.LayoutParams.WRAP_CONTENT
        if (shown) runCatching { wm.updateViewLayout(root, params) }
        // 복원하면 창 전체가 화면 안에 들어오도록 크기가 정해진 뒤 위치를 맞춘다.
        if (!value) root.post { clampToScreen() }
    }

    /**
     * 통화 중(true)이면 지금 자리·크기를 기억해 두고, 화면 맨 위 가운데의 작은 "⏸ 통화 중 — 쉬는 중" 표시로 줄인다.
     * 이 표시는 터치를 받지 않고(FLAG_NOT_TOUCHABLE), 시스템이 아래 앱으로 터치를 넘겨 주는 투명도 이하로 그린다.
     * 통화가 끝나면(false) 원래 자리·크기·모양으로 되돌린다.
     */
    fun setPaused(value: Boolean) {
        if (value == paused) return
        paused = value
        if (value) {
            savedX = params.x
            savedY = params.y
            expanded.visibility = View.GONE
            mini.visibility = View.GONE
            pausedLabel.visibility = View.VISIBLE
            root.background = GradientDrawable().apply {
                setColor(BG)
                cornerRadius = dp(32).toFloat()
            }
            params.flags = params.flags or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
            params.alpha = runCatching {
                minOf(0.8f, ctx.getSystemService(InputManager::class.java).maximumObscuringOpacityForTouch)
            }.getOrDefault(0.8f)
            params.width = WindowManager.LayoutParams.WRAP_CONTENT
            params.height = dp(64)
            params.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            params.x = 0
            params.y = 0
            if (shown) runCatching { wm.updateViewLayout(root, params) }
        } else {
            pausedLabel.visibility = View.GONE
            params.flags = params.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE.inv()
            params.alpha = 1f
            params.gravity = Gravity.TOP or Gravity.START
            params.x = savedX
            params.y = savedY
            // setMinimized가 보이는 모양·배경·크기를 원래대로 맞추고 화면 안으로 옮긴다.
            setMinimized(minimized)
            root.post { if (!paused) clampToScreen() }
        }
    }

    /** 끌어서 창을 옮긴다. 거의 움직이지 않고 뗐으면 [onTap]. */
    private fun dragListener(onTap: (() -> Unit)?): View.OnTouchListener = object : View.OnTouchListener {
        private var downX = 0f
        private var downY = 0f
        private var startX = 0
        private var startY = 0
        private var moved = false
        private val slop = dp(8)

        override fun onTouch(v: View, e: MotionEvent): Boolean {
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    downX = e.rawX; downY = e.rawY
                    startX = params.x; startY = params.y
                    moved = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - downX
                    val dy = e.rawY - downY
                    if (!moved && (dx * dx + dy * dy) > slop * slop) moved = true
                    if (moved) {
                        params.x = (startX + dx).toInt().coerceIn(0, (screenW() - params.width).coerceAtLeast(0))
                        params.y = (startY + dy).toInt().coerceIn(0, (screenH() - dp(64)).coerceAtLeast(0))
                        if (shown) runCatching { wm.updateViewLayout(root, params) }
                    }
                }
                MotionEvent.ACTION_UP -> if (!moved) onTap?.invoke()
            }
            return true
        }
    }

    private companion object {
        val WHITE = Color.WHITE
        val GRAY = Color.parseColor("#BBBBBB")
        val BG = Color.argb(242, 0x11, 0x11, 0x11) // 95% 불투명
        const val PAUSED_TEXT = "⏸ 통화 중 — 쉬는 중"
    }
}
