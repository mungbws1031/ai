package kr.deulimi.app.vibe

import android.app.Notification
import android.app.NotificationManager
import kr.deulimi.core.Situation
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RelayFilterTest {
    private val high = NotificationManager.IMPORTANCE_HIGH
    private val low = NotificationManager.IMPORTANCE_LOW

    @Test fun otherNormalNotificationRelayed() {
        assertTrue(shouldRelay(Situation.OTHER, NotificationManager.IMPORTANCE_DEFAULT, 0, false))
        assertTrue(shouldRelay(Situation.OTHER, high, 0, false))
    }

    @Test fun otherLowImportanceSkipped() {
        assertFalse(shouldRelay(Situation.OTHER, low, 0, false))
        assertFalse(shouldRelay(Situation.OTHER, NotificationManager.IMPORTANCE_MIN, 0, false))
    }

    @Test fun otherOnlyAlertOnceUpdateSkipped() {
        assertFalse(shouldRelay(Situation.OTHER, high, Notification.FLAG_ONLY_ALERT_ONCE, false))
    }

    @Test fun otherOnlyAlertOnceFirstPostRelayed() {
        assertTrue(shouldRelay(Situation.OTHER, high, Notification.FLAG_ONLY_ALERT_ONCE, false, seenBefore = false))
    }

    @Test fun otherAmbientSkipped() {
        assertFalse(shouldRelay(Situation.OTHER, high, 0, true))
    }

    @Test fun unknownImportanceNotFilteredByImportance() {
        assertTrue(shouldRelay(Situation.OTHER, null, 0, false))
    }

    @Test fun smsAndKakaoKeepRelaying() {
        for (s in listOf(Situation.SMS, Situation.KAKAO)) {
            assertTrue(shouldRelay(s, low, Notification.FLAG_ONLY_ALERT_ONCE, true))
        }
    }
}
