# android

The Android app of Volan, in Kotlin with Jetpack Compose. So far it starts and shows its name. It runs from Android 12 on and does not need the services of Google.

## Build it

You need Java 25 and the Android tools; `ANDROID_HOME` says where they are. Gradle comes by itself. Android Studio brings the tools and opens this folder as a project.

```shell
./gradlew check assembleDebug    # format, lint, tests, tested lines, and the app
```

## Start it on a phone

1. On the phone: Settings → About, tap the build number seven times, then switch on "USB debugging" in the developer options. A Xiaomi also needs "Install via USB" there.
2. Connect it and allow the computer on the phone.
3. `./gradlew installDebug`, then open "Volan".

Without building: every run of the checks that touches this folder keeps the app for 7 days as `app-android-…`, at the bottom of its page on GitHub. Unpack it and run `adb install app-debug.apk`. Every machine signs the test build with a key of its own, so remove the old one first: `adb uninstall com.volan.app.test`.

The test build is called `com.volan.app.test`, the release `com.volan.app`. So both fit on one phone.

## Where things are

| Place | |
| --- | --- |
| `app/src/main` | The app: code, texts, manifest |
| `app/src/test` | Tests that need no phone; Robolectric plays Android |
| `gradle/libs.versions.toml` | Every library and tool with its version |
| `app/gradle.lockfile` | Every version the module `app` uses, also what a library brings along; not what the plugins of Gradle bring. Generated, and read by Trivy |

## Use it for another project

The names stand only here:

| Name | Where |
| --- | --- |
| Project | `settings.gradle.kts`, `app/src/main/res/values/strings.xml` (what the person sees, also in `MainActivityTest`) |
| `applicationId` and package | `app/build.gradle.kts`, the folders `com/volan/app` with the `package` line of their files, and `ReleaseManifestTest` |

These pages name them too.

## More

- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)
- [Why a native app](../docs/decisions/0002-android-app-and-web-app.md)
