package kr.deulimi.core

import org.junit.Assert.assertEquals
import org.junit.Test

class PlaceholderTest {
    @Test
    fun appNameIsDeulimi() {
        assertEquals("들리미", DeulimiInfo.APP_NAME)
    }
}
