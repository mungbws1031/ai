package kr.deulimi.core

import org.junit.Assert.assertEquals
import org.junit.Test

class CallerLabelTest {
    @Test fun labels() {
        assertEquals("엄마", CallerLabel.of("엄마", "010"))
        assertEquals("010-1234-5678", CallerLabel.of(null, "010-1234-5678"))
        assertEquals("모르는 번호", CallerLabel.of(" ", null))
        assertEquals("모르는 번호", CallerLabel.of(null, ""))
    }
}
