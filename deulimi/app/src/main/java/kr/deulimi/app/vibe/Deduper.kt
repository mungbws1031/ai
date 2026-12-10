package kr.deulimi.app.vibe

/** 같은 키가 [windowMs] 안에 다시 오면 막는다. 막힌 시도는 창을 늘리지 않는다. */
class Deduper(private val windowMs: Long) {
    private val last = HashMap<String, Long>()

    fun accept(key: String, nowMs: Long): Boolean {
        val prev = last[key]
        if (prev != null && nowMs - prev < windowMs) return false
        last[key] = nowMs
        return true
    }
}
