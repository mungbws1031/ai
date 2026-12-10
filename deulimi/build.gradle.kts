// 안드로이드 플러그인은 :app 모듈에서만 해석한다(SDK 없는 환경에서도 :core를 빌드할 수 있도록).
plugins {
    alias(libs.plugins.kotlin.jvm) apply false
    alias(libs.plugins.kotlin.serialization) apply false
}
