package kr.deulimi.app

import kr.deulimi.app.ui.CARD_SP_MIN
import kr.deulimi.app.ui.filteredBy
import kr.deulimi.app.ui.movedInView
import kr.deulimi.app.ui.shrinkCardSp
import kr.deulimi.core.Card
import kr.deulimi.core.CardCategory
import org.junit.Assert.assertEquals
import org.junit.Test

class CardLogicTest {
    private val list = listOf(
        Card("a", "A", CardCategory.DAILY),
        Card("b", "B", CardCategory.SHOP),
        Card("c", "C", CardCategory.DAILY),
        Card("d", "D", CardCategory.SHOP),
    )

    @Test fun filterAllAndCategory() {
        assertEquals(4, list.filteredBy(null).size)
        assertEquals(listOf("a", "c"), list.filteredBy(CardCategory.DAILY).map { it.id })
    }

    @Test fun moveInFilteredViewSwapsWithVisibleNeighbour() {
        val r = list.movedInView("c", -1, CardCategory.DAILY)
        assertEquals(listOf("c", "b", "a", "d"), r.map { it.id })
    }

    @Test fun moveAtEdgeOrUnknownUnchanged() {
        assertEquals(list, list.movedInView("a", -1, null))
        assertEquals(list, list.movedInView("zz", 1, null))
        assertEquals(list, list.movedInView("c", 1, CardCategory.DAILY))
    }

    @Test fun shrinkStopsAtFloor() {
        assertEquals(92, shrinkCardSp(96))
        assertEquals(CARD_SP_MIN, shrinkCardSp(CARD_SP_MIN))
        assertEquals(CARD_SP_MIN, shrinkCardSp(30))
    }
}
