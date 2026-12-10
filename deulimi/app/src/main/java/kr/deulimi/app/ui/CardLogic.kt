package kr.deulimi.app.ui

import kr.deulimi.core.Card
import kr.deulimi.core.CardCategory
import kr.deulimi.core.moved

/** 분류 탭에 맞는 카드만 고른다. category가 null이면 "전체". */
fun List<Card>.filteredBy(category: CardCategory?): List<Card> =
    if (category == null) this else filter { it.category == category }

/**
 * 현재 탭에서 보이는 순서 기준으로 카드를 위(-1)/아래(+1)로 옮긴다.
 * 전체 목록에서는 보이는 이웃 카드의 자리로 끼워 넣는다. 끝이거나 없는 id면 그대로.
 */
fun List<Card>.movedInView(id: String, delta: Int, category: CardCategory?): List<Card> {
    val view = filteredBy(category)
    val vi = view.indexOfFirst { it.id == id }
    val ni = vi + delta
    if (vi < 0 || ni !in view.indices) return this
    val from = indexOfFirst { it.id == id }
    val to = indexOfFirst { it.id == view[ni].id }
    return moved(from, to)
}

/** 큰 글씨 자동 크기: 한 단계씩 줄일 값. 바닥(28)에서 멈춘다. */
const val CARD_SP_MAX = 96
const val CARD_SP_MIN = 28
fun shrinkCardSp(sp: Int): Int = (sp - 4).coerceAtLeast(CARD_SP_MIN)
