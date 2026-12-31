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

The test build is called `com.volan.app.test`, the release `com.volan.app`. So both fit on one phone. A third, `com.volan.app.shrunk`, is the release as the emulator tries it, signed with the key for trying out.

## Start it on an emulator

`node tools/emulator.mjs` does what the pipeline does: it downloads the emulator and an image without the services of Google (3.5 GB on the disk, only the first time), starts the phone without a window, runs the tests of `app/src/androidTest` with the shrunk app, and stops the phone. It needs Node 24, an x86 processor and, on Linux, the right to use `/dev/kvm`: `sudo usermod -aG kvm $USER`, then sign in again. The head of the file names the single steps, such as `start` and `stop`.

When it fails, it prints why the app fell over. The whole log of the phone is `build/emulator/logcat.txt`.

## Where things are

| Place | |
| --- | --- |
| `app/src/main` | The app: code, texts, manifest |
| `app/src/test` | Tests that need no phone; Robolectric plays Android |
| `app/src/androidTest` | The few tests that need an emulator |
| `tools/emulator.mjs`, `tools/emulator.json` | Starts the emulator; which image, and how long it may take |
| `gradle/libs.versions.toml` | Every library and tool with its version |
| `app/gradle.lockfile` | Every version the module `app` uses, also what a library brings along; not what the plugins of Gradle bring. Generated, and read by Trivy |

## Use it for another project

The names stand only here:

| Name | Where |
| --- | --- |
| Project | `settings.gradle.kts`, `app/src/main/res/values/strings.xml` (what the person sees, also in `MainActivityTest` and `StartTest`) |
| `applicationId` and package | `app/build.gradle.kts`, the folders `com/volan/app` with the `package` line of their files, `ReleaseManifestTest` and `StartTest` |

These pages name them too.

## More

- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)
- [Why a native app](../docs/decisions/0002-android-app-and-web-app.md)
