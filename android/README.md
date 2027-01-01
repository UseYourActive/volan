# android

The Android app of Volan, in Kotlin with Jetpack Compose. People connect it to their Volan, sign in, see what ends next and their cars, also without a connection, and add, change and archive cars. It runs from Android 12 on and does not need the services of Google.

## Build it

You need Java 25 and the Android tools; `ANDROID_HOME` says where they are. Gradle comes by itself. Android Studio brings the tools and opens this folder as a project.

```shell
./gradlew check assembleDebug    # format, lint, tests, tested lines, and the app
```

## Install a release

Every [release](https://github.com/UseYourActive/volan/releases) made after the key was there brings `volan-1.2.3.apk` and its checksum. The commands run in the folder with both files.

| What | How |
| --- | --- |
| Install or update on the phone itself | [How to install the app](../docs/how-to/install-the-app.md) |
| Install or update from a computer | `adb install -r volan-1.2.3.apk` |
| Was it loaded completely? | `sha256sum --check volan-1.2.3.apk.sha256` |
| Does it come from this project? | `gh attestation verify volan-1.2.3.apk --repo UseYourActive/volan`. It fails for a file that no pipeline of this repository made |
| Which key signed it? | `apksigner verify --print-certs volan-1.2.3.apk`. The SHA-256 digest is the same for every version |

`versionName` is the version of the release, `versionCode` is major × 1,000,000 + minor × 1,000 + patch. A build that is no release is always 0.1.0 with the number 1.

## Start it on a phone

1. On the phone: Settings → About, tap the build number seven times, then switch on "USB debugging" in the developer options. A Xiaomi also needs "Install via USB" there.
2. Connect it and allow the computer on the phone.
3. `./gradlew installDebug`, then open "Volan".

Without building: every run of the checks that touches this folder keeps the app for 7 days as `app-android-…`, at the bottom of its page on GitHub. Unpack it and run `adb install app-debug.apk`. Every machine signs the test build with a key of its own, so remove the old one first: `adb uninstall com.volan.app.test`.

The test build is called `com.volan.app.test`, the release `com.volan.app`. So both fit on one phone. A third, `com.volan.app.shrunk`, is the release as the emulator tries it, signed with the key for trying out.

## Try it with the Volan on the laptop

[How to try the app with the laptop](../docs/how-to/try-the-app-with-the-laptop.md): the test build proposes its address, and `adb reverse` leads the phone there.

## Start it on an emulator

`node tools/emulator.mjs` does what the pipeline does: it downloads the emulator and an image without the services of Google (3.5 GB on the disk, only the first time), starts the phone without a window, runs the tests of `app/src/androidTest` with the shrunk app, and stops the phone. It needs Node 24, an x86 processor and, on Linux, the right to use `/dev/kvm`: `sudo usermod -aG kvm $USER`, then sign in again. The head of the file names the single steps, such as `start` and `stop`.

When it fails, it prints why the app fell over. The whole log of the phone is `build/emulator/logcat.txt`.

`node tools/update.mjs` tries an update on the same emulator: it builds two versions, signs them as a release is signed, with a key made for the try, and installs the second over the first. It stops when data is lost or when an app with another key gets in. Run it when signing or the numbers of the version change; the pipeline does not.

## Where things are

| Place | |
| --- | --- |
| `api-management/used` | Copies of the contracts of the services this app calls; the calls are made from them in every build |
| `app/src/main` | The app: code, texts, manifest |
| `app/build/pictures` | A picture of every part and page, after `./gradlew testDebugUnitTest` |
| `app/src/test` | Tests that need no phone; Robolectric plays Android |
| `app/src/debug` | What only the test build has: `http`, and the address of the laptop as a proposal |
| `app/src/shrunk` | A page only for the tests on the emulator; the release does not have it |
| `app/src/androidTest` | The few tests that need an emulator |
| `tools/emulator.mjs`, `tools/emulator.json` | Starts the emulator; which image, and how long it may take |
| `tools/played-volan.mjs` | Plays a server and its sign-in for the test on the emulator, or for you |
| `tools/update.mjs` | Tries on the emulator that a release installs over the one before |
| `tools/android-cli.mjs` | Looks things up with the command line of Google, in one fixed version; [when to use it](AGENTS.md#look-things-up) |
| `../tools/ci/sign-app.mjs` | Signs the app of a release and attaches it |
| `gradle/libs.versions.toml` | Every library and tool with its version |
| `app/gradle.lockfile` | Every version the module `app` uses, also what a library brings along; not what the plugins of Gradle bring. Generated, and read by Trivy |

## Use it for another project

The names stand only here:

| Name | Where |
| --- | --- |
| Project | `settings.gradle.kts`, `app/src/main/res/values/strings.xml` and `values-bg/strings.xml` (what the person sees, also in `MainActivityTest`, `SignInPagesTest` and `StartTest`) |
| `applicationId` and package | `app/build.gradle.kts`, the folders `com/volan/app` with the `package` line of their files, `ReleaseManifestTest` and `ShrunkCallsTest` |
| `applicationId` once more, for trying an update | `tools/update.mjs` |
| `applicationId` once more, in the addresses to which the played sign-in sends people back; `BrowserTest` needs them | `APPS` in `../web/localdeployment/stand-ins/login.mjs`, and its test `../web/tools/web/login.test.mjs` |
| File in the release | `../tools/ci/sign-app.mjs` |

These pages name them too, and so do `../web/README.md` and [the how-to for the messages of Google](../docs/how-to/make-the-entry-for-google-messages.md).

## More

- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)
- [Why the refresh token is stored](docs/decisions/0001-the-refresh-token-is-stored-encrypted.md)
- [How a page looks and behaves on a phone](docs/design.md)
- [Why a native app](../docs/decisions/0002-android-app-and-web-app.md)
