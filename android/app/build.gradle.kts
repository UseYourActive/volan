import com.android.build.api.artifact.SingleArtifact
import com.android.build.api.variant.HostTestBuilder
import org.openapitools.generator.gradle.plugin.tasks.GenerateTask

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.compose.compiler)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.kover)
    alias(libs.plugins.ksp)
    alias(libs.plugins.openapi.generator)
}

android {
    namespace = "com.volan.app"
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }

    defaultConfig {
        applicationId = "com.volan.app"
        minSdk = 31
        targetSdk = 37
        // release.yml hands them over from CHANGELOG.md; what is built elsewhere is no release
        versionCode = providers.gradleProperty("appVersionCode").map(String::toInt).getOrElse(1)
        versionName = providers.gradleProperty("appVersionName").getOrElse("0.1.0")
        // AppAuth asks for it, although the manifest leaves its receiver out: SignInAnswerActivity takes the answer
        manifestPlaceholders["appAuthRedirectScheme"] = "unused"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        debug {
            // Both fit on one phone
            applicationIdSuffix = ".test"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
        // The release as the emulator starts it: shrunk in the same way, but signed with the key for trying out
        create("shrunk") {
            initWith(getByName("release"))
            applicationIdSuffix = ".shrunk"
            signingConfig = signingConfigs.getByName("debug")
            proguardFile("emulator-app-rules.pro")
            testProguardFile("emulator-test-rules.pro")
        }
    }
    testBuildType = "shrunk"

    buildFeatures {
        compose = true
    }

    androidResources {
        // The settings of Android then offer these languages for the app; res/resources.properties names the one in values/
        generateLocaleConfig = true
        // Without this line a German phone would mix the German words of a library with English ones of the app
        localeFilters += listOf("en", "bg")
    }

    // Words.kt asks for the texts of one language, so a bundle has to bring both to every phone
    bundle {
        language { enableSplit = false }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    lint {
        warningsAsErrors = true
        // These turn red when somebody else publishes a version, without a change here. Dependabot brings the updates.
        disable += listOf("AndroidGradlePluginVersion", "GradleDependency", "NewerVersionAvailable")
    }

    testOptions {
        unitTests.isIncludeAndroidResources = true
    }
}

// Every version stands in gradle.lockfile, also those that a library brings along. How to renew it: agents/playbooks/library.md
dependencyLocking {
    lockAllConfigurations()
    lockMode = LockMode.STRICT
}

// Android lint 9.5.3 brings versions with known holes for itself. They are not in the app. Remove this when lint brings newer ones.
configurations.matching { it.name == "androidLintTool" }.configureEach {
    resolutionStrategy.force(libs.bouncycastle.pkix, libs.bouncycastle.prov, libs.bouncycastle.util, libs.guava)
}

// The same for what writes the code of the database: Room 3.0.3 brings Guava 33.2.1 (CVE-2026-102554). It is not in the app either.
configurations.matching { it.name.endsWith("_kspClasspath") || it.name.endsWith("KotlinProcessorClasspath") }.configureEach {
    resolutionStrategy.force(libs.guava)
}

// The calls and data of the service, made from its contract in every build. They never get into Git.
val garageContract = rootProject.layout.projectDirectory.file("api-management/used/garage-v1/openapi.yaml")
val garageCalls =
    tasks.register<GenerateTask>("generateGarageCalls") {
        generatorName = "kotlin"
        inputSpec = garageContract
        outputDir = layout.buildDirectory.dir("generated/garage-v1")
        cleanupOutput = true
        packageName = "com.volan.app.generated.garage.v1"
        configOptions =
            mapOf(
                "library" to "jvm-okhttp4",
                "serializationLibrary" to "kotlinx_serialization",
                // A word that the service adds to a list later is read as "unknown" and does not stop the app
                "enumUnknownDefaultCase" to "true",
                // Not src/main: CodeQL counts the files that people wrote there (codeql.yml)
                "sourceFolder" to "kotlin",
            )
        globalProperties =
            mapOf(
                "apis" to "",
                "models" to "",
                "supportingFiles" to "",
                "apiDocs" to "false",
                "modelDocs" to "false",
                "apiTests" to "false",
                "modelTests" to "false",
            )
    }

// The job "app" of build-android.yml saves the cache of Gradle, and the job "emulator" works offline with it. These libraries are
// needed only there, and the Android plugin asks for them so late that building the shrunk app does not fetch them all
tasks.register("fetchEmulatorLibraries") {
    description = "Downloads the libraries that only the tests on the emulator need"
    val needed = listOf("composeMappingProducerClasspath", "unified-test-platform-gradle-work-action")
    // named() fails with the name when a new version of a plugin calls it differently
    val libraries = files(needed.map { configurations.named(it) })
    inputs.files(libraries)
    doLast { println("${libraries.files.size} libraries") }
}

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.activity.compose)
    implementation(libs.appauth)
    implementation(libs.compose.material3)
    implementation(libs.coroutines.core)
    implementation(libs.okhttp)
    implementation(libs.room.runtime)
    implementation(libs.serialization.json)

    ksp(libs.room.compiler)

    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
    testImplementation(libs.junit)
    testImplementation(libs.mockwebserver)
    testImplementation(libs.robolectric)
    testImplementation(libs.roborazzi)
    testImplementation(libs.roborazzi.compose)

    androidTestImplementation(libs.junit)
    androidTestImplementation(libs.androidx.test.runner)
}

kover {
    reports {
        // Nobody wrote it, and it holds calls that no page uses yet
        filters { excludes { packages("com.volan.app.generated") } }
        variant("debug") {
            verify {
                rule("The lowest share of tested lines; it may only rise") {
                    minBound(90)
                }
            }
        }
    }
}

// By itself "check" looks only at rules for all variants together, and the tests run only the debug one
tasks.named("check") { dependsOn("koverVerifyDebug") }

// EmulatorTestsTest counts them. Without this line Gradle would not run it again after a new one
tasks.withType<Test>().configureEach {
    inputs.dir("src/androidTest").withPropertyName("emulatorTests").withPathSensitivity(PathSensitivity.RELATIVE)
}

// The colours of the web client, for ThemeTest, and the pictures of the parts and pages. Both have to be known to Gradle: a changed
// colour runs the tests again, and a result from the cache brings its pictures along
val pictures = layout.buildDirectory.dir("pictures")
tasks.withType<Test>().configureEach {
    val webColours = rootDir.resolve("../web/src/theme-colours.json")
    inputs.file(garageContract).withPropertyName("garageContract").withPathSensitivity(PathSensitivity.NONE)
    systemProperty("garageContract", garageContract.asFile.path)
    inputs.file(webColours).withPropertyName("webColours").withPathSensitivity(PathSensitivity.NONE)
    inputs.dir("src/main/kotlin").withPropertyName("sources").withPathSensitivity(PathSensitivity.RELATIVE)
    outputs.dir(pictures).withPropertyName("pictures")
    systemProperty("robolectric.graphicsMode", "NATIVE")
    systemProperty("roborazzi.test.record", "true")
    // A picture of a part that is gone would stay
    val old = pictures.map { it.asFile }
    doFirst { old.get().deleteRecursively() }
}

/** Hands the manifest of the release, as it is after merging, to the tests. */
class ReleaseManifest(
    @get:InputFile
    @get:PathSensitive(PathSensitivity.NONE)
    val file: Provider<RegularFile>,
) : CommandLineArgumentProvider {
    override fun asArguments() = listOf("-DreleaseManifest=${file.get().asFile}")
}

androidComponents {
    // By itself the Android plugin tests on the computer only the build that the emulator starts
    beforeVariants { variant ->
        variant.hostTests[HostTestBuilder.UNIT_TEST_TYPE]?.enable = variant.buildType == "debug"
    }
    onVariants { variant -> variant.sources.kotlin!!.addGeneratedSourceDirectory(garageCalls, GenerateTask::outputDir) }
    onVariants(selector().withBuildType("release")) { release ->
        val manifest = release.artifacts.get(SingleArtifact.MERGED_MANIFEST)
        tasks.withType<Test>().configureEach { jvmArgumentProviders.add(ReleaseManifest(manifest)) }
    }
}
