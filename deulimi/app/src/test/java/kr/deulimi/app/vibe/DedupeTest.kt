package kr.deulimi.app.vibe

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DedupeTest {
    @Test fun secondWithinWindowRejected() {
        val d = Deduper(2000)
        assertTrue(d.accept("a", 0))
        assertFalse(d.accept("a", 1999))
    }

    @Test fun acceptedAfterWindow() {
        val d = Deduper(2000)
        assertTrue(d.accept("a", 0))
        assertFalse(d.accept("a", 1500))
        assertTrue(d.accept("a", 2000))
    }

    @Test fun keysAreIndependent() {
        val d = Deduper(2000)
        assertTrue(d.accept("a", 0))
        assertTrue(d.accept("b", 100))
        assertFalse(d.accept("b", 200))
    }
}
