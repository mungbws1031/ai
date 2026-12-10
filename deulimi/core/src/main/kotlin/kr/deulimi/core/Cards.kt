package kr.deulimi.core

import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.Serializable

/** 필담 카드 분류. [label]은 화면에 보이는 이름. */
enum class CardCategory(val label: String) {
    DAILY("일상"),
    SHOP("가게"),
    HOSPITAL("병원"),
    EMERGENCY("긴급"),
}

/** 필담 카드 한 장. [id]는 고정 문자열이고, [text]는 상대에게 보여 줄 문장. */
@Serializable
data class Card(val id: String, val text: String, val category: CardCategory)

/** 처음 설치했을 때 보이는 기본 카드 9장. */
object DefaultCards {
    val list: List<Card> = listOf(
        Card("d1", "귀가 잘 안 들려요. 천천히 말하거나 글로 써 주세요", CardCategory.DAILY),
        Card("d2", "여기에 적어 주세요", CardCategory.DAILY),
        Card("d3", "다시 한 번 말해 주세요", CardCategory.DAILY),
        Card("d4", "잠깐만요", CardCategory.DAILY),
        Card("d5", "감사합니다", CardCategory.DAILY),
        Card("d6", "화장실이 어디예요?", CardCategory.SHOP),
        Card("d7", "카드로 결제할게요", CardCategory.SHOP),
        Card("d8", "도와주세요", CardCategory.EMERGENCY),
        Card("d9", "119에 신고해 주세요", CardCategory.EMERGENCY),
    )
}

/** 카드 목록 편집 함수. 모든 함수는 새 목록을 돌려주고 원본은 바꾸지 않는다. */

/** 문장을 앞뒤 공백 없이 다듬는다. 빈 문장이면 null. */
private fun cleanText(text: String): String? = text.trim().ifEmpty { null }

/** 맨 뒤에 새 카드를 붙인다. 빈 문장이면 원본 그대로. */
fun List<Card>.added(text: String, category: CardCategory, newId: String): List<Card> {
    val clean = cleanText(text) ?: return this
    return this + Card(newId, clean, category)
}

/** [id] 카드의 문장과 분류를 바꾼다. 빈 문장이거나 없는 id면 원본 그대로. */
fun List<Card>.updated(id: String, text: String, category: CardCategory): List<Card> {
    val clean = cleanText(text) ?: return this
    if (none { it.id == id }) return this
    return map { if (it.id == id) Card(id, clean, category) else it }
}

/** [id] 카드를 지운다. 없는 id면 원본 그대로. */
fun List<Card>.removed(id: String): List<Card> {
    if (none { it.id == id }) return this
    return filterNot { it.id == id }
}

/** [from] 위치의 카드를 [to] 위치로 옮긴다. 범위 밖 번호면 원본 그대로. */
fun List<Card>.moved(from: Int, to: Int): List<Card> {
    if (from !in indices || to !in indices) return this
    val result = toMutableList()
    result.add(to, result.removeAt(from))
    return result
}

/** 카드 목록을 저장 문자열(JSON)로 바꾸고 되돌린다. */
object CardCodec {
    private val json = Json { ignoreUnknownKeys = true }
    private val serializer = ListSerializer(Card.serializer())

    fun encode(cards: List<Card>): String = json.encodeToString(serializer, cards)

    /**
     * 저장 문자열을 카드 목록으로 바꾼다.
     * 값이 없거나 깨졌으면 기본 카드를 돌려준다. `"[]"`는 사용자가 다 지운 것이므로 빈 목록이다.
     */
    fun decode(json: String?): List<Card> {
        if (json.isNullOrBlank()) return DefaultCards.list
        return try {
            this.json.decodeFromString(serializer, json)
        } catch (e: Exception) {
            DefaultCards.list
        }
    }
}
