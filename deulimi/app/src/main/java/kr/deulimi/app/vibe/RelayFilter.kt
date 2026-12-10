package kr.deulimi.app.vibe

import android.app.Notification
import android.app.NotificationManager
import kr.deulimi.core.Situation

/**
 * 알림을 진동으로 다시 알릴지 정한다 (순수 함수: 숫자만 받는다).
 * 문자·카톡은 지금처럼 항상 알린다. "기타 앱"은 시스템이 조용히 두는 알림을 거른다:
 * - 중요도가 기본보다 낮은 알림 (기기 관리, 디지털 웰빙, 날씨 같은 조용한 알림)
 * - 이미 올라온 알림의 갱신 (FLAG_ONLY_ALERT_ONCE이면서 같은 알림을 이미 본 경우 — 처음 온 알림은 울린다)
 * - 조용한(ambient) 알림
 * [importance]를 모르면(순위 정보를 못 읽음) null을 넘긴다. 그때는 중요도로는 거르지 않는다.
 */
fun shouldRelay(situation: Situation, importance: Int?, flags: Int, ambient: Boolean, seenBefore: Boolean = true): Boolean {
    if (situation == Situation.SMS || situation == Situation.KAKAO) return true
    if (importance != null && importance < NotificationManager.IMPORTANCE_DEFAULT) return false
    if (seenBefore && flags and Notification.FLAG_ONLY_ALERT_ONCE != 0) return false
    if (ambient) return false
    return true
}
