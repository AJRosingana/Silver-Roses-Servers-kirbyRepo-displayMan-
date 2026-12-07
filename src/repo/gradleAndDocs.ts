export interface RepoFile {
  path: string;
  module: 'root' | 'library' | 'demo' | 'tests';
  language: 'kotlin' | 'xml' | 'gradle' | 'markdown' | 'properties' | 'gitignore' | 'yaml';
  summary: string;
  content: string;
}

export const GRADLE_AND_DOCS_FILES: RepoFile[] = [
  {
    path: 'settings.gradle.kts',
    module: 'root',
    language: 'gradle',
    summary: 'Multi-module Gradle settings for the standalone reusable library (:secondary-display-ux) and sample app (:demo-app).',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "android-secondary-display-ux"
include(":secondary-display-ux")
include(":demo-app")
`,
  },
  {
    path: 'build.gradle.kts',
    module: 'root',
    language: 'gradle',
    summary: 'Root Gradle Kotlin DSL build configuration (AGP 8.7, Kotlin 2.0.21).',
    content: `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("com.android.library") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`,
  },
  {
    path: 'jitpack.yml',
    module: 'root',
    language: 'yaml',
    summary: 'JitPack build descriptor enabling 1-line Maven dependency publishing directly from GitHub.',
    content: `jdk:
  - openjdk17
install:
  - ./gradlew :secondary-display-ux:publishToMavenLocal
`,
  },
  {
    path: '.github/workflows/android-ci.yml',
    module: 'root',
    language: 'yaml',
    summary: 'GitHub Actions CI workflow that runs JVM unit tests and uploads the reusable release .aar artifact.',
    content: `name: Android Library CI

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'

      - name: Run Library Unit Tests
        run: ./gradlew :secondary-display-ux:testDebugUnitTest

      - name: Assemble Reusable Library AAR
        run: ./gradlew :secondary-display-ux:assembleRelease

      - name: Upload Library AAR Artifact
        uses: actions/upload-artifact@v4
        with:
          name: secondary-display-ux-release-aar
          path: secondary-display-ux/build/outputs/aar/*-release.aar
`,
  },
  {
    path: 'gradle.properties',
    module: 'root',
    language: 'properties',
    summary: 'AndroidX, Kotlin code style, and Gradle JVM tuning.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: '.gitignore',
    module: 'root',
    language: 'gitignore',
    summary: 'Standard Android & Gradle ignore rules for GitHub.',
    content: `*.iml
.gradle
/local.properties
/.idea/
.DS_Store
/build
/captures
.externalNativeBuild
.cxx
**/build/
`,
  },
  {
    path: 'secondary-display-ux/build.gradle.kts',
    module: 'library',
    language: 'gradle',
    summary: 'Project-agnostic Android Library module (minSdk 28, compileSdk 35, AAR + Maven publish).',
    content: `plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
    id("maven-publish")
}

android {
    namespace = "com.secondarydisplay.ux"
    compileSdk = 35

    defaultConfig {
        minSdk = 28
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        consumerProguardFiles("consumer-rules.pro")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    publishing {
        singleVariant("release") {
            withSourcesJar()
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.9.0")
}

afterEvaluate {
    publishing {
        publications {
            create<MavenPublication>("release") {
                from(components["release"])
                groupId = "com.github.secondarydisplay"
                artifactId = "secondary-display-ux"
                version = "1.0.0"
            }
        }
    }
}
`,
  },
  {
    path: 'secondary-display-ux/src/main/AndroidManifest.xml',
    module: 'library',
    language: 'xml',
    summary: 'Library manifest declaring optional overlay permissions without polluting host Activity stack.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Optional: Required only when hosting SecondaryDisplaySurface via SYSTEM_ALERT_WINDOW -->
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />

    <!-- Optional: Required when projecting onto a VirtualDisplay with foreground presentation -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />

</manifest>
`,
  },
  {
    path: 'demo-app/build.gradle.kts',
    module: 'demo',
    language: 'gradle',
    summary: 'Standalone demo Android application showing Kirby overlay adapter consuming :secondary-display-ux.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.secondarydisplay.ux.demo"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.secondarydisplay.ux.demo"
        minSdk = 28
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation(project(":secondary-display-ux"))
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
`,
  },
  {
    path: 'demo-app/src/main/AndroidManifest.xml',
    module: 'demo',
    language: 'xml',
    summary: 'Demo app manifest registering MainActivity with isolated overlay configuration.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />

    <application
        android:allowBackup="true"
        android:label="SecondaryDisplay UX Demo"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.DayNight.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize"
            android:launchMode="singleTask">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

    </application>
</manifest>
`,
  },
  {
    path: 'README.md',
    module: 'root',
    language: 'markdown',
    summary: 'Standalone library architecture, GitHub/JitPack publishing guide, AAR export, and multi-project integration.',
    content: `# android-secondary-display-ux

Standalone, modular, project-agnostic Android Kotlin library (\`minSdk 28\`, \`compileSdk 35\`) for **Simulated Secondary Display UX Management & Interactivity** and **Trailing Cursor / Party-Follower Formations**.

Designed to be pushed as its own GitHub repository and consumed cleanly by **Kirby** (\`kirbyRepo\`) or any other Android companion, HUD, or overlay application via **JitPack**, **Gradle Composite Build**, **Git Submodule**, or prebuilt **.aar**.

## Module Structure

\`\`\`text
android-secondary-display-ux/
├── .github/workflows/android-ci.yml      # Automated JVM unit tests + release .aar build
├── jitpack.yml                           # 1-line GitHub -> JitPack Maven distribution
├── secondary-display-ux/                 # Project-agnostic reusable Android library module
│   └── src/main/kotlin/com/secondarydisplay/ux/
│       ├── core/model/                   # DisplayState, CursorPartyModel, CanvasStroke
│       ├── core/display/                 # SimulatedDisplayController, BoundsCalculator, IsolatedDisplayHost, CompanionRiderAdapter
│       ├── core/cursor/                  # TrailingCursorEngine (Final Fantasy party + city-zone peel-off)
│       └── ui/                           # SecondaryDisplaySurface, InteractiveCanvasView, TrailingPartyOverlayView
└── demo-app/                             # Reference demo including KirbyCompanionAdapter
\`\`\`

## 3 Ways to Consume in Kirby or Any Other Android Project

### 1. JitPack (Recommended for Multi-Project Reuse)
Push this repository to GitHub, create a release tag (e.g. \`v1.0.0\`), and add to any Android project:
\`\`\`kotlin
// settings.gradle.kts
maven("https://jitpack.io")

// app/build.gradle.kts
implementation("com.github.<your-user>:android-secondary-display-ux:v1.0.0")
\`\`\`

### 2. Gradle Composite Build (Live Local Iteration with \`kirbyRepo\`)
\`\`\`kotlin
// kirbyRepo/settings.gradle.kts
includeBuild("../android-secondary-display-ux") {
    dependencySubstitution {
        substitute(module("com.github.secondarydisplay:secondary-display-ux"))
            .using(project(":secondary-display-ux"))
    }
}
\`\`\`

### 3. Drop-In Module or Prebuilt AAR
Copy only the \`secondary-display-ux/\` folder into any Android repo and add \`include(":secondary-display-ux")\` to \`settings.gradle.kts\`, or attach the release \`.aar\` produced by GitHub Actions CI.

## Running Unit Tests

\`\`\`bash
./gradlew :secondary-display-ux:testDebugUnitTest
\`\`\`
`,
  },
];
