package kr.deulimi.core

/**
 * 자막 줄 버퍼. 확정된 문장은 [lines]에 쌓고, 인식 중인 글자는 [partial]에 둔다.
 * 줄이 [maxLines]를 넘으면 가장 오래된 줄부터 버린다.
 */
class CaptionBuffer(val maxLines: Int = 5) {
    private val _lines = mutableListOf<String>()

    /** 확정된 자막 줄 (읽기 전용 복사본). */
    val lines: List<String>
        get() = _lines.toList()

    /** 인식 중인 글자. */
    var partial: String = ""
        private set

    fun onPartial(text: String) {
        partial = text
    }

    fun onFinal(text: String) {
        partial = ""
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return
        _lines.add(trimmed)
        while (_lines.size > maxLines) {
            _lines.removeAt(0)
        }
    }

    fun clear() {
        _lines.clear()
        partial = ""
    }
}

/** 통화 상태. */
enum class CallState { IDLE, RINGING, OFFHOOK }

/** 자막 듣기 여부를 정하는 규칙. 통화 중이거나 벨이 울리면 듣지 않는다. */
object CaptionPolicy {
    fun shouldListen(userWantsCaptions: Boolean, call: CallState): Boolean =
        userWantsCaptions && call == CallState.IDLE
}
