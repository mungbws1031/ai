pluginManagement {
    repositories {
        google()
        gradlePluginPortal()
        maven("https://repo1.maven.org/maven2")
    }
}
dependencyResolutionManagement {
    repositories {
        google()
        maven("https://repo1.maven.org/maven2")
    }
}
rootProject.name = "feedsaver"
include(":core")
// 안드로이드 앱 모듈은 Android SDK가 있을 때만 (CI·Android Studio). SDK 없는 곳에선 core 테스트만.
if (System.getenv("ANDROID_HOME") != null || System.getenv("ANDROID_SDK_ROOT") != null || file("local.properties").exists()) {
    include(":app")
}
