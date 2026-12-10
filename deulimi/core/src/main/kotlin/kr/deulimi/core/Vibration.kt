package kr.deulimi.core

/** 알림 상황. 상황마다 다른 진동 패턴을 쓴다. */
enum class Situation { CALL, FAVORITE_CALL, SMS, KAKAO, OTHER }

val Situation.label: String
    get() = when (this) {
        Situation.CALL -> "전화"
        Situation.FAVORITE_CALL -> "즐겨찾기 전화"
        Situation.SMS -> "문자"
        Situation.KAKAO -> "카카오톡"
        Situation.OTHER -> "기타 앱"
    }

/**
 * 진동 패턴. timings는 밀리초 단위로 [대기, 진동, 대기, 진동, ...] 순서이며
 * 첫 칸(대기)은 항상 0으로 시작한다.
 */
data class VibePattern(val id: String, val label: String, val timings: List<Long>)

object PatternLibrary {
    private val longThree = VibePattern("long3", "길게 세 번", listOf(0, 600, 300, 600, 300, 600))
    private val shortThree = VibePattern("short3", "짧게 세 번", listOf(0, 150, 150, 150, 150, 150))
    private val heartbeat = VibePattern("heartbeat", "심장 박동", listOf(0, 150, 120, 150, 800))
    private val sos = VibePattern(
        "sos", "SOS",
        listOf(0, 100, 100, 100, 100, 100, 200, 300, 100, 300, 100, 300, 200, 100, 100, 100, 100, 100)
    )
    private val double = VibePattern("double", "톡톡 두 번", listOf(0, 120, 120, 120))
    private val wave = VibePattern("wave", "점점 길게", listOf(0, 100, 100, 200, 100, 300, 100, 400))
    private val single = VibePattern("single", "한 번", listOf(0, 500))

    val all: List<VibePattern> = listOf(longThree, shortThree, heartbeat, sos, double, wave, single)

    val defaults: Map<Situation, String> = mapOf(
        Situation.CALL to longThree.id,
        Situation.FAVORITE_CALL to heartbeat.id,
        Situation.SMS to double.id,
        Situation.KAKAO to shortThree.id,
        Situation.OTHER to single.id,
    )

    /** 모르는 id면 기타 앱 기본 패턴을 돌려준다. */
    fun byId(id: String): VibePattern {
        val fallbackId = defaults.getValue(Situation.OTHER)
        return all.firstOrNull { it.id == id } ?: all.first { it.id == fallbackId }
    }
}

private val SMS_PACKAGES = setOf("com.samsung.android.messaging", "com.google.android.apps.messaging")
private const val KAKAO_PACKAGE = "com.kakao.talk"

fun classifyNotification(packageName: String): Situation = when (packageName) {
    in SMS_PACKAGES -> Situation.SMS
    KAKAO_PACKAGE -> Situation.KAKAO
    else -> Situation.OTHER
}

fun classifyCall(isFavorite: Boolean): Situation =
    if (isFavorite) Situation.FAVORITE_CALL else Situation.CALL
