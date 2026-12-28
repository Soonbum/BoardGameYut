plugins {
    id("com.android.application")
}

// 웹 빌드 결과(dist/)를 그대로 앱에 넣는다.
val webDist = rootDir.resolve("../dist")
// GitHub Actions가 넘겨 준다. 손으로 빌드하면 비어 있어 디버그 키로 서명한다.
val releaseKeystore = System.getenv("ANDROID_KEYSTORE_FILE")
val buildNumber = System.getenv("APP_BUILD_NUMBER")?.toInt() ?: 1

android {
    // 한 번 배포한 뒤에는 바꾸면 안 된다. 바꾸면 다른 앱이 되어 업데이트가 되지 않는다.
    namespace = "io.github.soonbum.yut"
    compileSdk = 37

    defaultConfig {
        applicationId = "io.github.soonbum.yut"
        minSdk = 26
        targetSdk = 36
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
    }

    signingConfigs {
        if (releaseKeystore != null) {
            create("release") {
                storeFile = file(releaseKeystore)
                // 비밀은 키 저장소 파일 자체다. 파일은 저장소에 올리지 않는다.
                storePassword = "android"
                keyAlias = "boardgame"
                keyPassword = "android"
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName(if (releaseKeystore != null) "release" else "debug")
        }
    }

    sourceSets {
        getByName("main").assets.srcDir(webDist)
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core:1.20.0")
    implementation("androidx.webkit:webkit:1.18.0")
}

val checkWebDist by tasks.registering {
    val index = webDist.resolve("index.html")
    doLast { check(index.exists()) { "dist/index.html이 없습니다. 먼저 npm run build를 실행하세요." } }
}
tasks.named("preBuild") { dependsOn(checkWebDist) }
