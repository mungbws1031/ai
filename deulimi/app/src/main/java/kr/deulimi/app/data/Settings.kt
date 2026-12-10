package kr.deulimi.app.data

import android.content.Context
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kr.deulimi.core.PatternLibrary
import kr.deulimi.core.Situation

const val CAPTION_SP_MIN = 20
const val CAPTION_SP_MAX = 48
const val CAPTION_SP_DEFAULT = 28

/** 상황별 기본 진동 패턴 (순수 함수 — 테스트용). */
fun defaultPatternMap(): Map<Situation, String> = PatternLibrary.defaults

/** 자막 글씨 크기를 20~48sp로 맞춘다. */
fun clampCaptionSp(v: Int): Int = v.coerceIn(CAPTION_SP_MIN, CAPTION_SP_MAX)

private val Context.dataStore by preferencesDataStore(name = "deulimi_settings")

class SettingsRepo(context: Context) {
    private val store = context.applicationContext.dataStore

    private fun patternKey(s: Situation) = stringPreferencesKey("pattern_${s.name}")
    private val cardsKey = stringPreferencesKey("cards_json")
    private val captionSpKey = intPreferencesKey("caption_text_sp")
    private val channelVersionKey = intPreferencesKey("channel_version")
    private val onboardingDoneKey = booleanPreferencesKey("onboarding_done")

    val patternFor: Flow<Map<Situation, String>> = store.data.map { p: Preferences ->
        val defaults = defaultPatternMap()
        Situation.values().associateWith { s -> p[patternKey(s)] ?: defaults.getValue(s) }
    }

    suspend fun setPattern(s: Situation, id: String) {
        store.edit { it[patternKey(s)] = id }
    }

    val cardsJson: Flow<String?> = store.data.map { it[cardsKey] }

    suspend fun setCardsJson(json: String) {
        store.edit { it[cardsKey] = json }
    }

    val captionTextSp: Flow<Int> = store.data.map { clampCaptionSp(it[captionSpKey] ?: CAPTION_SP_DEFAULT) }

    suspend fun setCaptionTextSp(sp: Int) {
        store.edit { it[captionSpKey] = clampCaptionSp(sp) }
    }

    /** 알림 채널 이름을 바꿔 새 설정을 적용하기 위한 버전 (기본 1). */
    val channelVersion: Flow<Int> = store.data.map { it[channelVersionKey] ?: 1 }

    suspend fun bumpChannelVersion(): Int {
        var next = 1
        store.edit {
            next = (it[channelVersionKey] ?: 1) + 1
            it[channelVersionKey] = next
        }
        return next
    }

    val onboardingDone: Flow<Boolean> = store.data.map { it[onboardingDoneKey] ?: false }

    suspend fun setOnboardingDone() {
        store.edit { it[onboardingDoneKey] = true }
    }
}
