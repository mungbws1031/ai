package kr.deulimi.app

import kr.deulimi.app.data.clampCaptionSp
import kr.deulimi.app.data.defaultPatternMap
import kr.deulimi.core.PatternLibrary
import kr.deulimi.core.Situation
import org.junit.Assert.assertEquals
import org.junit.Test

class SettingsDefaultsTest {
    @Test fun clampCaptionSp_limits() {
        assertEquals(20, clampCaptionSp(5))
        assertEquals(48, clampCaptionSp(99))
        assertEquals(28, clampCaptionSp(28))
    }

    @Test fun defaultPatternMap_coversAllSituations() {
        val m = defaultPatternMap()
        assertEquals(Situation.values().toSet(), m.keys)
        assertEquals(PatternLibrary.defaults, m)
    }
}
