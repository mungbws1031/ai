package kr.deulimi.core

/** 테두리 깜빡임 타이밍. 초당 3회 미만이어야 한다 (2.5Hz). */
object FlashTiming {
    const val ON_MS = 200L
    const val OFF_MS = 200L

    fun hz(): Double = 1000.0 / (ON_MS + OFF_MS)
}
