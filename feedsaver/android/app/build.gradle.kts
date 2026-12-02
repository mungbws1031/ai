plugins {
    id("com.android.application") version "8.13.0"
}

android {
    namespace = "app.feedsaver"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.feedsaver"
        minSdk = 29          // 안드로이드 10+ : 저장 권한 없이 사진 폴더에 저장 가능
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    signingConfigs {
        // 개인용 사이드로드 앱. 업데이트 설치가 되도록 고정된 디버그 키를 저장소에 둔다.
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        getByName("debug") {
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":core"))
}
