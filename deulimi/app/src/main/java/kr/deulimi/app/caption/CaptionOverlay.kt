package kr.deulimi.app.caption

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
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
 */
class CaptionOverlay(
    context: Context,
    textSp: Int,
    private val onSizeChange: (Int) -> Unit = {},
    private val onClose: () -> Unit = {},
) {
    private val ctx = context.applicationContext
    private val wm = ctx.getSystemService(WindowManager::class.java)
    private val density = ctx.resources.displayMetrics.density
    private var sp = clampCaptionSp(textSp)
    private var lastLines: List<String> = emptyList()
    private var lastPartial = ""
    private var minimized = false
    private var shown = false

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
        minWidth = dp(56)
        minHeight = dp(56)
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
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
                setTextColor(WHITE)
                setPadding(dp(12), 0, 0, 0)
                setOnTouchListener(dragListener(null))
            }
            addView(title, LinearLayout.LayoutParams(0, dp(56), 1f))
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

    private val root: FrameLayout = FrameLayout(ctx).apply {
        addView(expanded, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        addView(mini, FrameLayout.LayoutParams(dp(64), dp(64)))
        applyBackground(this)
    }

    init {
        scroll.setOnTouchListener(dragListener(null))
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
        runCatching { wm.removeView(root) }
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
        expanded.visibility = if (value) View.GONE else View.VISIBLE
        mini.visibility = if (value) View.VISIBLE else View.GONE
        applyBackground(root)
        params.width = if (value) dp(64) else expandedWidth()
        params.height = if (value) dp(64) else WindowManager.LayoutParams.WRAP_CONTENT
        if (shown) runCatching { wm.updateViewLayout(root, params) }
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
    }
}
