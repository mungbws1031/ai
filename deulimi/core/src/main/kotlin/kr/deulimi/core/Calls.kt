package kr.deulimi.core

/** 놓친 전화 한 건. [label]은 발신자 이름 또는 번호, [atMillis]는 벨이 울린 시각. */
data class MissedCall(val label: String, val atMillis: Long)

/** [MissedCallTracker]의 저장·복원용 상태. */
data class TrackerSnapshot(
    val missed: List<MissedCall> = emptyList(),
    val lastState: CallState? = null,
    val ringing: Boolean = false,
    val answered: Boolean = false,
    val ringLabel: String = "",
    val ringAt: Long = 0L,
)

/**
 * 통화 상태 변화를 받아 부재중 전화를 센다.
 * 벨이 울린 뒤 받지 않고 끊기면(OFFHOOK 없이 IDLE) 부재중 1건으로 본다.
 * 같은 상태가 연속으로 들어오면(중복 방송) 무시한다.
 */
class MissedCallTracker(restore: TrackerSnapshot? = null) {
    private val _missed = restore?.missed?.toMutableList() ?: mutableListOf()
    private var lastState: CallState? = restore?.lastState
    private var ringing = restore?.ringing ?: false
    private var answered = restore?.answered ?: false
    private var ringLabel = restore?.ringLabel ?: ""
    private var ringAt = restore?.ringAt ?: 0L

    /** 저장용 상태 복사본. [MissedCallTracker]의 생성자에 넘기면 그대로 이어서 동작한다. */
    fun snapshot() = TrackerSnapshot(missed, lastState, ringing, answered, ringLabel, ringAt)

    /** 부재중 목록 (읽기 전용 복사본). */
    val missed: List<MissedCall>
        get() = _missed.toList()

    fun onState(state: CallState, label: String, nowMillis: Long) {
        if (state == lastState) return
        lastState = state
        when (state) {
            CallState.RINGING -> {
                ringing = true
                answered = false
                ringLabel = label
                ringAt = nowMillis
            }
            CallState.OFFHOOK -> {
                if (ringing) answered = true
            }
            CallState.IDLE -> {
                if (ringing && !answered) {
                    _missed.add(MissedCall(ringLabel, ringAt))
                }
                ringing = false
                answered = false
            }
        }
    }

    /** 부재중 목록을 확인 처리하고 비운다. */
    fun acknowledge() {
        _missed.clear()
    }
}

/** 발신자 표시 문구. 이름 > 번호 > "모르는 번호" 순서이며, 공백만 있는 값은 없는 것으로 본다. */
object CallerLabel {
    private const val UNKNOWN = "모르는 번호"

    fun of(contactName: String?, number: String?): String {
        val name = contactName?.trim()?.takeIf { it.isNotEmpty() }
        if (name != null) return name
        val num = number?.trim()?.takeIf { it.isNotEmpty() }
        return num ?: UNKNOWN
    }
}
