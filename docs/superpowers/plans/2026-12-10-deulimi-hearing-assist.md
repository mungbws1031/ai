# 들리미 (청각장애인용 갤럭시 보조 앱) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Galaxy S20/S23용 안드로이드 앱 — 실시간 자막 팝업, 전화 수신 강력 알림, 필담 카드, 상황별 진동 패턴, 삼성 내장 기능 안내.

**Architecture:** `deulimi/` 아래 Gradle 프로젝트 2개 모듈. `core`는 순수 Kotlin/JVM(안드로이드 의존 없음) 로직 — 진동 패턴, 상황 분류, 자막 버퍼, 부재중 판정, 카드 저장 형식 — 이라 이 컨테이너에서 `gradle :core:test`로 검증한다. `app`은 Compose UI와 안드로이드 서비스·수신기로 `core`를 감싼다. 이 컨테이너는 `dl.google.com`(안드로이드 SDK)이 막혀 있으므로 `app`은 GitHub Actions에서 빌드·검증한다.

**Tech Stack:** Kotlin 2.0.21, AGP 8.7.3, Gradle 8.14 wrapper, Jetpack Compose (BOM 2024.12.01, Material3), DataStore Preferences 1.1.1, kotlinx-serialization-json 1.7.3, JUnit 4.13.2. compileSdk/targetSdk 35, minSdk 33. JDK 21.

**Spec:** `docs/superpowers/specs/2026-12-10-deulimi-hearing-assist-design.md`

## Global Constraints

- 폴더: 최상위 `deulimi/`. applicationId/패키지 `kr.deulimi` (`kr.deulimi.core`, `kr.deulimi.app`).
- minSdk 33 (Android 13), 화면·음성인식 모두 한국어(`ko-KR`). 모든 사용자 문구는 쉬운 한국어.
- 큰 버튼 최소 64dp, 본문 20sp 이상, 글자 대비 7:1 이상 (자막 창: 거의 검정 배경 `#111111` + 흰 글씨).
- 깜빡임(테두리·플래시)은 **초당 3회 미만** — 주기 400ms(켜짐 200 / 꺼짐 200, 2.5Hz).
- 대화 내용은 저장하지 않는다. 서버 음성인식 허용(첫 실행 안내에 한 줄 고지).
- 전화: 받기·거절 버튼을 만들지 않는다 (`ANSWER_PHONE_CALLS` 쓰지 않음). 테두리 깜빡임 창은 터치 통과(`FLAG_NOT_TOUCHABLE`)로 삼성 전화 화면을 가리지 않는다.
- 무음·방해금지에서도 전화 알림: `ACCESS_NOTIFICATION_POLICY`, 전화 채널 `setBypassDnd(true)`, 진동은 `USAGE_ALARM` 속성.
- 배포: GitHub Actions가 debug APK를 아티팩트로. 저장소에 커밋한 전용 디버그 키(`deulimi/app/debug.keystore`, 비밀번호 `android`, 별칭 `androiddebugkey`)로 서명해 업데이트 설치가 데이터를 지우지 않게 한다.
- 외부 서버·계정·분석 SDK 없음.

## Review Focus

1. **자막을 켜 둔 채 전화가 올 때** — 전화 알림은 반드시 울리고, 자막은 통화가 끝날 때까지 멈췄다가 다시 듣는다. → Task 3 `CaptionPolicyTest`.
2. **번호 숨김·모르는 번호** — 배너가 비거나 깨지지 않고 "모르는 번호"를 보인다. → Task 3 `CallerLabelTest`.
3. **아주 짧게 울리고 끊긴 전화 / 연속 두 통** — 받지 않았으면 각각 부재중으로 남고, 받은 전화는 남지 않는다. → Task 3 `MissedCallTrackerTest`.
4. **저장된 카드 파일이 비었거나 깨짐** — 앱이 죽지 않고 기본 카드로 돌아간다. → Task 4 `CardCodecTest`.
5. **말이 길게 이어지거나 중간 결과가 아주 빠르게 들어올 때** — 자막 창 줄 수가 제한되고 빈 결과는 줄을 늘리지 않는다. → Task 3 `CaptionBufferTest`.

---

### Task 1: 프로젝트 뼈대 + CI APK 빌드

**Files:**
- Create: `deulimi/settings.gradle.kts`, `deulimi/build.gradle.kts`, `deulimi/gradle.properties`, `deulimi/gradle/libs.versions.toml`, gradle wrapper (`deulimi/gradlew`, `deulimi/gradle/wrapper/*`)
- Create: `deulimi/core/build.gradle.kts` (kotlin("jvm") + serialization, JUnit4)
- Create: `deulimi/app/build.gradle.kts`, `deulimi/app/src/main/AndroidManifest.xml`, `deulimi/app/src/main/java/kr/deulimi/app/MainActivity.kt` (빈 Compose 화면 "들리미"), `deulimi/app/debug.keystore`
- Create: `.github/workflows/deulimi-android.yml`
- Create: `deulimi/README.md` (스택·모듈 구조·로컬 `:core:test`·CI APK)
- Modify: `AGENTS.md` (앱 목록에 `deulimi/` 한 줄 추가), `.gitignore`에 `deulimi/**/build/`, `deulimi/.gradle/`, `deulimi/local.properties`

**Interfaces:**
- Produces: `:core`(JVM 라이브러리), `:app`(가 `implementation(project(":core"))`). CI 아티팩트 이름 `deulimi-debug-apk`.

- [ ] **Step 1:** 뼈대 파일 작성. `app`의 `signingConfigs.debug`가 `debug.keystore`를 가리킨다. 키 생성: `keytool -genkeypair -v -keystore deulimi/app/debug.keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"`.
- [ ] **Step 2:** `cd deulimi && gradle wrapper --gradle-version 8.14` 후, `settings.gradle.kts`가 SDK 없는 환경에서도 `:core`만 설정되도록 `include(":core")`는 항상, `include(":app")`은 `System.getenv("ANDROID_HOME") != null || file("local.properties").exists()`일 때만.
- [ ] **Step 3:** 실행 `cd deulimi && ./gradlew :core:test` → 기대: `BUILD SUCCESSFUL`.
- [ ] **Step 4:** 워크플로 작성: `deulimi/**`, 워크플로 파일 변경 시 + `workflow_dispatch`. JDK 21(temurin), `android-actions/setup-android@v3` 패키지 `"platform-tools platforms;android-35 build-tools;35.0.0"`, `./gradlew :core:test :app:testDebugUnitTest :app:assembleDebug`, `actions/upload-artifact@v4` 이름 `deulimi-debug-apk` 경로 `deulimi/app/build/outputs/apk/debug/app-debug.apk`. `cook-android.yml`의 구조를 따른다.
- [ ] **Step 5:** 커밋·푸시 후 CI 확인: `gh api "repos/mungbws1031/ai/actions/runs?branch=ccr-9e770bcb-hm1ba9&per_page=5"` → 이 워크플로 실행 `conclusion: success`. 실패 시 로그(`.../runs/{id}/logs` 또는 jobs API)를 보고 고친다.

### Task 2: 진동 패턴·상황 분류·깜빡임 타이밍 (core)

**Files:**
- Create: `deulimi/core/src/main/kotlin/kr/deulimi/core/Vibration.kt`, `.../Flash.kt`
- Test: `deulimi/core/src/test/kotlin/kr/deulimi/core/VibrationTest.kt`, `.../FlashTest.kt`

**Interfaces:**
- Produces:
  - `enum class Situation { CALL, FAVORITE_CALL, SMS, KAKAO, OTHER }` + `val Situation.label: String` (전화 / 즐겨찾기 전화 / 문자 / 카카오톡 / 기타 앱)
  - `data class VibePattern(val id: String, val label: String, val timings: List<Long>)` — 짝수 칸 대기, 홀수 칸 진동(ms), 0으로 시작
  - `object PatternLibrary { val all: List<VibePattern>; fun byId(id: String): VibePattern; val defaults: Map<Situation, String> }` — `byId`는 모르는 id면 `defaults[OTHER]` 패턴
  - `fun classifyNotification(packageName: String): Situation` (SMS: `com.samsung.android.messaging`, `com.google.android.apps.messaging`; KAKAO: `com.kakao.talk`; 나머지 OTHER)
  - `fun classifyCall(isFavorite: Boolean): Situation`
  - `object FlashTiming { const val ON_MS = 200L; const val OFF_MS = 200L; fun hz(): Double }`

- [ ] **Step 1: 실패하는 테스트 작성**
```kotlin
@Test fun library_has_7_patterns_with_unique_ids() { assertEquals(7, PatternLibrary.all.size); assertEquals(7, PatternLibrary.all.map { it.id }.toSet().size) }
@Test fun every_pattern_starts_with_zero_and_has_vibration() { PatternLibrary.all.forEach { assertEquals(0L, it.timings[0]); assertTrue(it.timings.size >= 2); assertTrue(it.timings.all { t -> t >= 0 }) } }
@Test fun every_situation_has_default_and_call_differs_from_favorite_and_sms() { Situation.values().forEach { assertNotNull(PatternLibrary.defaults[it]) }; assertNotEquals(PatternLibrary.defaults[Situation.CALL], PatternLibrary.defaults[Situation.FAVORITE_CALL]); assertNotEquals(PatternLibrary.defaults[Situation.CALL], PatternLibrary.defaults[Situation.SMS]) }
@Test fun unknown_id_falls_back() { assertEquals(PatternLibrary.byId(PatternLibrary.defaults[Situation.OTHER]!!), PatternLibrary.byId("nope")) }
@Test fun classify() { assertEquals(Situation.KAKAO, classifyNotification("com.kakao.talk")); assertEquals(Situation.SMS, classifyNotification("com.samsung.android.messaging")); assertEquals(Situation.OTHER, classifyNotification("com.example")); assertEquals(Situation.FAVORITE_CALL, classifyCall(true)) }
@Test fun flash_is_below_3hz() { assertTrue(FlashTiming.hz() < 3.0) }
```
- [ ] **Step 2:** `./gradlew :core:test` → FAIL(미정의 심볼).
- [ ] **Step 3:** 구현. 패턴 7개: `long3`(길게×3), `short3`(짧게×3), `heartbeat`(심장박동), `sos`(··· ‒‒‒ ···), `double`(두 번 톡톡), `wave`(점점 길게), `single`(한 번). 기본값: CALL=`long3`, FAVORITE_CALL=`heartbeat`, SMS=`double`, KAKAO=`short3`, OTHER=`single`.
- [ ] **Step 4:** `./gradlew :core:test` → PASS.
- [ ] **Step 5:** 커밋 `feat(deulimi): 진동 패턴·상황 분류·깜빡임 타이밍`.

### Task 3: 자막 버퍼·자막 정책·부재중 판정·발신자 표시 (core)

**Files:**
- Create: `deulimi/core/src/main/kotlin/kr/deulimi/core/Caption.kt`, `.../Calls.kt`
- Test: `.../CaptionBufferTest.kt`, `.../CaptionPolicyTest.kt`, `.../MissedCallTrackerTest.kt`, `.../CallerLabelTest.kt`

**Interfaces:**
- Produces:
  - `class CaptionBuffer(val maxLines: Int = 5) { val lines: List<String>; val partial: String; fun onPartial(text: String); fun onFinal(text: String); fun clear() }` — `onFinal`은 trim 후 빈 문자열이면 무시하고 partial만 비움; 넘치면 오래된 줄부터 버림
  - `enum class CallState { IDLE, RINGING, OFFHOOK }`
  - `object CaptionPolicy { fun shouldListen(userWantsCaptions: Boolean, call: CallState): Boolean }` — 통화 중/벨 울림이면 false
  - `data class MissedCall(val label: String, val atMillis: Long)`
  - `class MissedCallTracker { val missed: List<MissedCall>; fun onState(state: CallState, label: String, nowMillis: Long); fun acknowledge() }` — RINGING 후 OFFHOOK 없이 IDLE이면 1건 추가
  - `object CallerLabel { fun of(contactName: String?, number: String?): String }` — 이름 > 번호 > `"모르는 번호"` (공백만 있는 값은 없는 것으로)

- [ ] **Step 1: 실패하는 테스트 작성**
```kotlin
// CaptionBufferTest
@Test fun final_moves_partial_to_lines() { val b = CaptionBuffer(); b.onPartial("밥 먹"); assertEquals("밥 먹", b.partial); b.onFinal("밥 먹었어?"); assertEquals(listOf("밥 먹었어?"), b.lines); assertEquals("", b.partial) }
@Test fun caps_lines() { val b = CaptionBuffer(maxLines = 5); repeat(8) { b.onFinal("문장$it") }; assertEquals((3..7).map { "문장$it" }, b.lines) }
@Test fun blank_final_ignored() { val b = CaptionBuffer(); b.onPartial("음"); b.onFinal("   "); assertTrue(b.lines.isEmpty()); assertEquals("", b.partial) }
// CaptionPolicyTest
@Test fun pauses_during_call() { assertFalse(CaptionPolicy.shouldListen(true, CallState.RINGING)); assertFalse(CaptionPolicy.shouldListen(true, CallState.OFFHOOK)); assertTrue(CaptionPolicy.shouldListen(true, CallState.IDLE)); assertFalse(CaptionPolicy.shouldListen(false, CallState.IDLE)) }
// MissedCallTrackerTest
@Test fun short_ring_then_idle_is_missed() { val t = MissedCallTracker(); t.onState(CallState.RINGING, "엄마", 1000); t.onState(CallState.IDLE, "엄마", 1500); assertEquals(listOf(MissedCall("엄마", 1000)), t.missed) }
@Test fun answered_is_not_missed() { val t = MissedCallTracker(); t.onState(CallState.RINGING, "엄마", 1); t.onState(CallState.OFFHOOK, "엄마", 2); t.onState(CallState.IDLE, "엄마", 3); assertTrue(t.missed.isEmpty()) }
@Test fun two_missed_calls_and_ack() { val t = MissedCallTracker(); listOf("A" to 1L, "B" to 10L).forEach { (n, at) -> t.onState(CallState.RINGING, n, at); t.onState(CallState.IDLE, n, at + 1) }; assertEquals(listOf("A", "B"), t.missed.map { it.label }); t.acknowledge(); assertTrue(t.missed.isEmpty()) }
// CallerLabelTest
@Test fun labels() { assertEquals("엄마", CallerLabel.of("엄마", "010")); assertEquals("010-1234-5678", CallerLabel.of(null, "010-1234-5678")); assertEquals("모르는 번호", CallerLabel.of(" ", null)); assertEquals("모르는 번호", CallerLabel.of(null, "")) }
```
- [ ] **Step 2:** `./gradlew :core:test` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `./gradlew :core:test` → PASS.
- [ ] **Step 5:** 커밋 `feat(deulimi): 자막 버퍼·통화 상태 로직`.

### Task 4: 필담 카드 모델·편집·저장 형식 (core)

**Files:**
- Create: `deulimi/core/src/main/kotlin/kr/deulimi/core/Cards.kt`
- Test: `.../CardsTest.kt`, `.../CardCodecTest.kt`

**Interfaces:**
- Produces:
  - `enum class CardCategory(val label: String) { DAILY("일상"), SHOP("가게"), HOSPITAL("병원"), EMERGENCY("긴급") }`
  - `@Serializable data class Card(val id: String, val text: String, val category: CardCategory)`
  - `object DefaultCards { val list: List<Card> }` — 설계 5.3의 9개 문장 그대로 (귀가 잘 안 들려요. 천천히 말하거나 글로 써 주세요 / 여기에 적어 주세요 / 다시 한 번 말해 주세요 / 잠깐만요 / 감사합니다 / 화장실이 어디예요? / 카드로 결제할게요 / 도와주세요 / 119에 신고해 주세요)
  - 순수 함수: `fun List<Card>.added(text: String, category: CardCategory, newId: String): List<Card>`, `.updated(id, text, category)`, `.removed(id)`, `.moved(from: Int, to: Int)` — 빈/공백 text 추가·수정은 원본 그대로 반환
  - `object CardCodec { fun encode(cards: List<Card>): String; fun decode(json: String?): List<Card> }` — null/빈/깨진 JSON → `DefaultCards.list`; `"[]"`(사용자가 다 지움) → 빈 목록

- [ ] **Step 1: 실패하는 테스트 작성**
```kotlin
@Test fun defaults_are_9_and_first_is_intro() { assertEquals(9, DefaultCards.list.size); assertEquals("귀가 잘 안 들려요. 천천히 말하거나 글로 써 주세요", DefaultCards.list[0].text) }
@Test fun add_update_remove_move() { var l = listOf<Card>().added("안녕", CardCategory.DAILY, "a").added("물", CardCategory.SHOP, "b"); l = l.updated("a", "안녕하세요", CardCategory.DAILY); assertEquals("안녕하세요", l[0].text); l = l.moved(1, 0); assertEquals("b", l[0].id); l = l.removed("b"); assertEquals(listOf("a"), l.map { it.id }) }
@Test fun blank_text_rejected() { val l = DefaultCards.list; assertEquals(l, l.added("  ", CardCategory.DAILY, "x")); assertEquals(l, l.updated(l[0].id, "", CardCategory.DAILY)) }
@Test fun roundtrip() { assertEquals(DefaultCards.list, CardCodec.decode(CardCodec.encode(DefaultCards.list))) }
@Test fun corrupt_or_missing_falls_back() { assertEquals(DefaultCards.list, CardCodec.decode(null)); assertEquals(DefaultCards.list, CardCodec.decode("")); assertEquals(DefaultCards.list, CardCodec.decode("{not json")) }
@Test fun empty_list_stays_empty() { assertTrue(CardCodec.decode("[]").isEmpty()) }
```
- [ ] **Step 2:** FAIL 확인. **Step 3:** 구현 (`Json { ignoreUnknownKeys = true }`). **Step 4:** PASS. **Step 5:** 커밋 `feat(deulimi): 필담 카드 모델·저장 형식`.

### Task 5: 앱 셸 — 홈·첫 설정(권한) 화면·설정 저장소

**Files:**
- Create: `deulimi/app/src/main/java/kr/deulimi/app/ui/Theme.kt` (큰 글씨·고대비), `ui/HomeScreen.kt`, `ui/OnboardingScreen.kt`, `Nav.kt`, `data/Settings.kt`, `Permissions.kt`
- Modify: `MainActivity.kt`, `AndroidManifest.xml`

**Interfaces:**
- Consumes: `PatternLibrary`, `Situation`, `CardCodec` (Task 2·4)
- Produces:
  - `class SettingsRepo(context: Context) { val patternFor: Flow<Map<Situation, String>>; suspend fun setPattern(s: Situation, id: String); val cardsJson: Flow<String?>; suspend fun setCardsJson(json: String); val captionTextSp: Flow<Int>; suspend fun setCaptionTextSp(sp: Int) }` (DataStore, 자막 글씨 기본 28sp, 범위 20–48)
  - `object Permissions { fun status(context: Context): List<PermissionItem> }`, `data class PermissionItem(val key: String, val title: String, val granted: Boolean, val openSettings: (Context) -> Unit)` — 항목: 마이크, 전화 상태, 통화 기록, 연락처, 알림 보내기, 다른 앱 위에 표시, 알림 접근, 방해금지 무시, 배터리 최적화 제외
  - 라우트: `home`, `onboarding`, `captions`(Task 7 설정), `cards`(Task 8), `vibration`(Task 9), `samsung`(Task 10)
- 홈: 설계 5.6 배치(2×2 큰 버튼) + 맨 위 상태줄 "전화 알림 켜짐 ✅ / 꺼짐 ⚠️ (눌러서 고치기)" — 필수 권한 하나라도 빠지면 꺼짐. 첫 실행이면 `onboarding`으로. 온보딩 첫 줄 고지: "자막을 만들 때 말소리가 구글·삼성 음성인식 서버를 거칩니다. 대화 내용은 이 앱에 저장하지 않아요."
- Manifest 권한: `RECORD_AUDIO, READ_PHONE_STATE, READ_CALL_LOG, READ_CONTACTS, POST_NOTIFICATIONS, SYSTEM_ALERT_WINDOW, ACCESS_NOTIFICATION_POLICY, REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, FOREGROUND_SERVICE, FOREGROUND_SERVICE_MICROPHONE, FOREGROUND_SERVICE_SPECIAL_USE, RECEIVE_BOOT_COMPLETED, VIBRATE, CAMERA`(플래시용 `CameraManager.setTorchMode`에는 권한 불필요하나 일부 기기 대비 선언만), `INTERNET`.

- [ ] **Step 1:** 화면·저장소 구현. 테스트: `app/src/test/.../SettingsDefaultsTest.kt` — `SettingsRepo`의 기본값 계산을 순수 함수 `defaultPatternMap(): Map<Situation,String> = PatternLibrary.defaults`, `clampCaptionSp(v: Int): Int`로 분리해 `assertEquals(20, clampCaptionSp(5)); assertEquals(48, clampCaptionSp(99)); assertEquals(28, clampCaptionSp(28))`.
- [ ] **Step 2:** 푸시 후 CI `:app:testDebugUnitTest :app:assembleDebug` success 확인.
- [ ] **Step 3:** 커밋 `feat(deulimi): 홈·첫 설정 화면`.

### Task 6: 전화 수신 강력 알림 + 부재중 배너

**Files:**
- Create: `app/src/main/java/kr/deulimi/app/call/PhoneStateReceiver.kt`, `call/CallAlertController.kt`, `call/EdgeFlashOverlay.kt`, `call/Torch.kt`, `call/MissedCallStore.kt`, `Channels.kt`, `BootReceiver.kt`
- Modify: `AndroidManifest.xml`, `ui/HomeScreen.kt` (부재중 배너)

**Interfaces:**
- Consumes: `CallState`, `CallerLabel`, `MissedCallTracker`, `classifyCall`, `PatternLibrary`, `FlashTiming`, `SettingsRepo.patternFor`
- Produces:
  - `object Channels { const val CALL = "call"; const val FAVORITE_CALL = "favorite_call"; const val SMS = "sms"; const val KAKAO = "kakao"; const val OTHER = "other"; fun ensure(context: Context, patterns: Map<Situation, String>) }` — 채널마다 `vibrationPattern`(LongArray), 소리 없음, 전화 두 채널 `setBypassDnd(true)`, 중요도 HIGH. 패턴 변경 시 채널 삭제 후 id 뒤에 버전 접미사(`call_v3`)로 재생성(채널 진동은 생성 후 못 바꾸므로) — 현재 버전은 DataStore에.
  - `object CallAlertController { fun start(context: Context, label: String, favorite: Boolean); fun stop(context: Context) }` — 테두리 깜빡임 창 + 손전등 깜빡임(`FlashTiming`) + 헤드업 알림 "📞 {label} 전화" (채널 CALL/FAVORITE_CALL) + `Vibrator`를 `VibrationAttributes.USAGE_ALARM`으로 반복 진동. stop 시 모두 해제.
  - `class EdgeFlashOverlay(context: Context) { fun show(); fun hide() }` — `TYPE_APPLICATION_OVERLAY`, `FLAG_NOT_TOUCHABLE or FLAG_NOT_FOCUSABLE or FLAG_SHOW_WHEN_LOCKED(가능 시)`, 화면 가장자리 24dp 두께 밝은 노랑(`#FFD600`)↔투명 교대.
- `PhoneStateReceiver`: 매니페스트 등록 `android.intent.action.PHONE_STATE`. 상태 문자열→`CallState`, 번호(`EXTRA_INCOMING_NUMBER`)로 연락처 이름·즐겨찾기(`ContactsContract.PhoneLookup`, `STARRED`) 조회 → RINGING이면 `start`, 그 외 `stop`. 모든 상태를 `MissedCallStore`(DataStore에 `MissedCallTracker` 상태 JSON 저장)로 전달. 같은 상태가 두 번 오는(듀얼 SIM·중복 브로드캐스트) 경우 무시.
- 부재중: 홈 맨 위 빨간 배너 "부재중 전화 N건 — {label} {HH:mm}" + "확인" 버튼(`acknowledge`). 부재중 발생 시 지속 알림도 하나 띄운다.
- `BootReceiver`: `BOOT_COMPLETED`에 채널 재생성만 (전화 감지는 매니페스트 수신기라 별도 서비스 불필요).

- [ ] **Step 1:** 테스트 `app/src/test/.../ChannelIdsTest.kt` — 순수 함수 `fun channelId(base: String, version: Int): String`(`"call_v3"`)과 `fun phoneStateOf(extra: String?): CallState?`(`"RINGING"`→RINGING, `"OFFHOOK"`→OFFHOOK, `"IDLE"`→IDLE, 기타/null→null) 검증.
- [ ] **Step 2:** 구현. **Step 3:** CI success 확인. **Step 4:** 커밋 `feat(deulimi): 전화 수신 강력 알림·부재중 배너`.

### Task 7: 실시간 자막 팝업

**Files:**
- Create: `app/src/main/java/kr/deulimi/app/caption/CaptionService.kt`, `caption/SpeechLoop.kt`, `caption/CaptionOverlay.kt`, `caption/CaptionTileService.kt`, `caption/TileLaunchActivity.kt`
- Modify: `AndroidManifest.xml`, `ui/HomeScreen.kt` (자막 켜기/끄기 버튼)

**Interfaces:**
- Consumes: `CaptionBuffer`, `CaptionPolicy`, `CallState`, `SettingsRepo.captionTextSp`
- Produces:
  - `class CaptionService : Service` — FGS 유형 `microphone`, 상시 알림 "듣는 중 — 눌러서 끄기". 액션 `kr.deulimi.CAPTION_START` / `CAPTION_STOP`. `PHONE_STATE`를 동적 수신해 `CaptionPolicy.shouldListen`이 false면 `SpeechLoop.pause()`, 다시 true면 `resume()`.
  - `class SpeechLoop(context: Context, onPartial: (String) -> Unit, onFinal: (String) -> Unit) { fun start(); fun pause(); fun resume(); fun stop() }` — 메인 스레드. `RecognizerIntent` `ko-KR`, `EXTRA_PARTIAL_RESULTS=true`, `EXTRA_PREFER_OFFLINE=false`. `onResults`/`onError(NO_MATCH, SPEECH_TIMEOUT)` 후 즉시 재시작; `ERROR_RECOGNIZER_BUSY`·`CLIENT`는 300ms 뒤 재시작; 재시작 중 시작음을 줄이려 `AudioManager.adjustStreamVolume(STREAM_NOTIFICATION/SYSTEM, ADJUST_MUTE)`를 서비스 동안 적용하고 stop에서 원복.
  - `class CaptionOverlay(context: Context, textSp: Int) { fun show(); fun render(lines: List<String>, partial: String); fun hide() }` — 설계 5.1 스케치: 상단줄 "● 듣는 중  A- A+ ─ ✕", 확정 줄 흰색, 진행 줄 회색(`#BBBBBB`), 배경 `#111111` 95% 불투명, 끌어서 이동, ─ 누르면 64dp 동그라미로 최소화(누르면 복원), ✕는 서비스 종료. A-/A+는 4sp 단위로 `setCaptionTextSp`.
  - 타일: `onClick`에서 `startActivityAndCollapse(PendingIntent)`로 `TileLaunchActivity`(투명, 즉시 서비스 시작 후 finish).
- 오버레이 권한·마이크 권한이 없으면 시작 대신 온보딩 해당 항목으로 보낸다.

- [ ] **Step 1:** 구현 (이 Task의 순수 로직은 Task 3에서 테스트됨). **Step 2:** CI success 확인. **Step 3:** 커밋 `feat(deulimi): 실시간 자막 팝업`.

### Task 8: 필담 카드 화면

**Files:**
- Create: `app/src/main/java/kr/deulimi/app/ui/CardsScreen.kt`, `ui/CardFullScreen.kt`, `ui/CardEditDialog.kt`

**Interfaces:**
- Consumes: `Card`, `CardCategory`, `CardCodec`, 목록 편집 함수(Task 4), `SettingsRepo.cardsJson/setCardsJson`
- 화면: 분류 탭(전체/일상/가게/병원/긴급), 2열 큰 카드 격자, 맨 위 "✏️ 직접 쓰기"(입력 후 바로 전체 화면). 카드 누름 → 전체 화면(흰 배경·검정 굵은 글씨, 글이 화면에 맞도록 자동 크기 최대 96sp, 화면 켜짐 유지, "↻ 뒤집기" 버튼으로 180° 회전, 아무 데나 두 번 누르면 닫기). 길게 누름 → 수정/삭제/위로/아래로. "+ 카드 추가". 카드가 0개면 "카드가 없어요. + 를 눌러 만들어 보세요" 안내. 새 id는 `UUID.randomUUID().toString()`.

- [ ] **Step 1:** 구현. **Step 2:** CI success. **Step 3:** 커밋 `feat(deulimi): 필담 카드 화면`.

### Task 9: 진동 패턴 설정 + 문자·카톡 진동

**Files:**
- Create: `app/src/main/java/kr/deulimi/app/vibe/AlertListenerService.kt`, `ui/VibrationScreen.kt`
- Modify: `AndroidManifest.xml`

**Interfaces:**
- Consumes: `Situation`, `PatternLibrary`, `classifyNotification`, `Channels`, `SettingsRepo.patternFor/setPattern`
- `AlertListenerService : NotificationListenerService` — 우리 앱 자신의 알림은 무시. `classifyNotification(sbn.packageName)`이 SMS/KAKAO/OTHER면 해당 채널로 내용 없는 짧은 알림("💬 카카오톡이 왔어요")을 게시해 채널 진동을 울리고 3초 뒤 취소. 같은 앱에서 2초 안에 다시 오면 무시(그룹 요약·업데이트 알림 중복 방지). 진행 중(`isOngoing`) 알림과 전화 앱 알림은 무시.
- 화면: 상황 5개 각각 행 — 상황 이름 + 현재 패턴 이름 + "바꾸기"(패턴 7개 목록, 각 "▶ 시험" 버튼으로 `Vibrator` 즉시 재생) . 하단 안내: "문자·카톡 앱의 기본 진동이 같이 울리면, 설정 → 알림 → 해당 앱에서 진동을 꺼 주세요."
- 저장 시 `Channels.ensure` 재호출(버전 올려 재생성).

- [ ] **Step 1:** 테스트 `app/src/test/.../DedupeTest.kt` — 순수 `class Deduper(windowMs: Long) { fun accept(key: String, nowMs: Long): Boolean }`: 같은 키 2000ms 안 두 번째는 false, 이후 true, 다른 키는 독립.
- [ ] **Step 2:** 구현. **Step 3:** CI success. **Step 4:** 커밋 `feat(deulimi): 상황별 진동 패턴`.

### Task 10: 삼성 내장 기능 안내 + 설치 문서

**Files:**
- Create: `app/src/main/java/kr/deulimi/app/ui/SamsungGuideScreen.kt`, `deulimi/docs/INSTALL.md`
- Modify: `deulimi/README.md`

**Interfaces:**
- 카드 3개: "통화 실시간 자막"(설정 → 접근성 → 청각 보조 → 실시간 자막), "소리 알림 — 초인종·아기 울음"(… → 소리 알림), "알림 플래시"(… → 고급 설정 → 플래시 알림). 각 "설정 열기": `Settings.ACTION_ACCESSIBILITY_SETTINGS`로 연다(세부 화면 직접 이동은 기기마다 달라 접근성 첫 화면까지).
- `INSTALL.md`: `cook/docs/RELEASE.md` 시험용 APK 절 형식으로 — GitHub Actions에서 `deulimi-debug-apk` 받기 → 압축 풀기 → 설치(출처 허용) → 앱 첫 설정 순서 → 실기기 확인 체크리스트(설계 8절: 잠금·무음·방해금지에서 테두리·플래시·진동, 받기 버튼 안 가림 / 다른 앱 위 자막 / 재부팅 후 전화 알림 / 업데이트 설치 후 카드 유지).

- [ ] **Step 1:** 구현·문서 작성. **Step 2:** CI success + 아티팩트 존재 확인(`gh api repos/mungbws1031/ai/actions/runs/{id}/artifacts` 에 `deulimi-debug-apk`). **Step 3:** 커밋 `feat(deulimi): 삼성 기능 안내·설치 문서`.
