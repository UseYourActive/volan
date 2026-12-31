# Architecture

One Gradle project of its own with one module, `app`. It talks to nobody yet.

| Question | Answer |
| --- | --- |
| What is on the screen | One activity, `MainActivity`, that draws with Compose and Material 3 |
| Where the look comes from | `theme/` has the colours and sizes, `shared/` the parts of every page; [the design guide](design.md) says how to use them. The colours are written down here once more. `ThemeTest` compares them with `web/src/theme-colours.json`, which the web client makes from its theme, and the pipeline runs it when that list changes |
| Which languages | English in `res/values`, Bulgarian in `res/values-bg`; lint stops at a missing translation. The Android plugin makes the list for the settings of Android from these folders. A phone in a third language gets English, also in numbers and money |
| How a page is looked at without a phone | `PicturesTest` draws every part and page with Robolectric and Roborazzi, in five looks. It fails only for a text that is cut off; the rest is looked at. The pipeline keeps the pictures as `pictures-android-…` for 7 days |
| What may leave the phone | Nothing by accident: no backup and no copy to another phone, also not to an iPhone (`data_extraction_rules.xml` excludes every place for each kind of copy), and no `http`. `ReleaseManifestTest` reads these rules, and the manifest of the release after merging, because a library can change it |
| Which permissions | Only those that `ReleaseManifestTest` lists with a reason |
| Which versions | `gradle/libs.versions.toml` names them, `app/gradle.lockfile` holds all of the module. The build stops when the first asks for a higher version than the second. A lower one does not stop it: the build silently keeps the locked version until the lock file is written again. The plugins of Gradle are fixed by the first file only; what they bring along is not locked |
| Why a Kotlin plugin in `build.gradle.kts` | The Android plugin brings an older Kotlin, and Compose needs its compiler in the same version as Kotlin |
| What is checked | `./gradlew check`: the format (ktlint through Spotless), Android lint with every warning as an error, the tests, and the lowest share of tested lines (Kover). Three warnings of lint about newer versions are off, because they turn red without a change; Dependabot brings the updates |
| What the pipeline does | [`build-android.yml`](../../.github/workflows/build-android.yml) compares the wrapper with the published ones, runs the tests of `tools/`, then the same command, and keeps the test build and the pictures. A second job starts the shrunk app on an emulator |
| What runs on the emulator | Only what Robolectric cannot show, at most 10 tests; `EmulatorTestsTest` counts them. So far: the shrunk app starts |
| Which build the emulator starts | `shrunk`: the release, with the key for trying out. One difference: it keeps the whole library of Kotlin and one class for tracing, because the tests run inside the app and need them (`emulator-app-rules.pro`). The test notices a removed class only when the start needs it, and never one of these. A class that another page or a tap needs, for example one called by its name, is not noticed: its rule for shrinking needs a proof of its own |
| Which phone | An image of Android without the services of Google, named in `tools/emulator.json`. `emulator.mjs check` fails when they are in it. The cache keeps the emulator until that file changes |
| Who says that the emulator was green | `tools/emulator.mjs` reads the report itself, because Gradle can be green after a crash ([lesson](../../docs/lessons/ci/gradle-was-green-after-a-crash.md)) |
| How a release gets its app | [`release.yml`](../../.github/workflows/release.yml) hands the version from `CHANGELOG.md` to Gradle and builds from the tag. A second job has the key, in the environment `release`, and runs only `tools/ci/sign-app.mjs`: a library that Gradle runs could otherwise read the key. The script signs, compares the fingerprint with the expected one, and deletes the file of the key also after a failure |
| What the proof of origin says | That `release.yml` of this repository made the file. It names the commit on which the run was started; when the app was attached later by hand, that is a newer commit of `main` than the tag it was built from |
| Who looks for security faults | CodeQL, in the job `codeql (android)` of [`codeql.yml`](../../.github/workflows/codeql.yml). It builds the release with an older Kotlin, for [this reason](../../docs/debt/0001-codeql-reads-the-app-with-an-older-kotlin.md), and fails when a Kotlin file was not read |

Rules live in the services, never in the app ([decision](../../docs/decisions/0002-android-app-and-web-app.md)).
