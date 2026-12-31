# Architecture

One Gradle project of its own with one module, `app`. It talks to nobody yet.

| Question | Answer |
| --- | --- |
| What is on the screen | One activity, `MainActivity`, that draws with Compose and Material 3 |
| What may leave the phone | Nothing by accident: no backup and no copy to another phone, also not to an iPhone (`data_extraction_rules.xml` excludes every place for each kind of copy), and no `http`. `ReleaseManifestTest` reads these rules, and the manifest of the release after merging, because a library can change it |
| Which permissions | Only those that `ReleaseManifestTest` lists with a reason |
| Which versions | `gradle/libs.versions.toml` names them, `app/gradle.lockfile` holds all of the module. The build stops when the first asks for a higher version than the second. A lower one does not stop it: the build silently keeps the locked version until the lock file is written again. The plugins of Gradle are fixed by the first file only; what they bring along is not locked |
| Why a Kotlin plugin in `build.gradle.kts` | The Android plugin brings an older Kotlin, and Compose needs its compiler in the same version as Kotlin |
| What is checked | `./gradlew check`: the format (ktlint through Spotless), Android lint with every warning as an error, the tests, and the lowest share of tested lines (Kover). Three warnings of lint about newer versions are off, because they turn red without a change; Dependabot brings the updates |
| What the pipeline does | [`build-android.yml`](../../.github/workflows/build-android.yml) compares the wrapper with the published ones, runs the same command and keeps the test build |
| Who looks for security faults | CodeQL, in the job `codeql (android)` of [`codeql.yml`](../../.github/workflows/codeql.yml). It builds the release with an older Kotlin, for [this reason](../../docs/debt/0001-codeql-reads-the-app-with-an-older-kotlin.md), and fails when a Kotlin file was not read |

Rules live in the services, never in the app ([decision](../../docs/decisions/0002-android-app-and-web-app.md)).
