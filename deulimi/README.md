# 들리미

청각장애 사용자의 갤럭시 폰을 위한 소리 인지 보조 안드로이드 앱 (Kotlin, Jetpack Compose).
외부 서버·계정·분석 도구가 없다. 단, 자막의 음성인식은 구글·삼성 음성인식 서버를 거친다 (대화 내용은 앱에 저장하지 않는다).
전화 알림은 재부팅 뒤 화면 잠금을 한 번 풀어야 동작한다 (자세한 내용은 설치 문서).

## 기능

- 자막 — 말소리를 한국어 글자로 바꿔 다른 앱 위에 띄움
- 전화 알림 — 전화가 오면 화면 테두리 깜빡임·플래시·진동 (무음·방해금지에서도)
- 필담 카드 — 자주 쓰는 말을 카드로 저장해 크게 보여 주기
- 진동 패턴 — 상황별(전화·문자·카톡 등) 진동 고르기
- 삼성 안내 — 갤럭시에 들어 있는 청각 보조 기능 찾아가기

폰에 설치하고 실기기를 확인하는 방법은 [`docs/INSTALL.md`](docs/INSTALL.md) 를 보세요.

## 스택

- 패키지/applicationId `kr.deulimi` (`kr.deulimi.core`, `kr.deulimi.app`)
- minSdk 33, compileSdk/targetSdk 35
- Kotlin 2.0.21, AGP 8.7.3, Gradle 8.14 (wrapper), JDK 21
- Compose BOM 2024.12.01 (Material3), DataStore Preferences 1.1.1, kotlinx-serialization-json 1.7.3
- 테스트: JUnit 4.13.2

## 모듈 구조

- `:core` — 순수 Kotlin JVM 라이브러리 (`kr.deulimi.core`). 안드로이드 SDK 없이 테스트 가능.
- `:app` — 안드로이드 앱 (`kr.deulimi.app`), `:core`에 의존.
  `settings.gradle.kts`는 `ANDROID_HOME` 환경변수나 `local.properties`가 있을 때만 `:app`을 포함한다.

## 로컬 테스트 (:core)

```
cd deulimi
./gradlew :core:test
```

## CI APK

`.github/workflows/deulimi-android.yml` 이 `deulimi/**` 변경 시 `:core:test`, `:app:testDebugUnitTest`,
`:app:assembleDebug` 를 실행하고 `deulimi-debug-apk` 아티팩트(`app-debug.apk`)를 올린다.
APK는 저장소에 커밋된 디버그 키(`app/debug.keystore`, 비밀번호 `android`)로 서명된다.
