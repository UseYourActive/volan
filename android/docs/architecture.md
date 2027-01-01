# Architecture

One Gradle project of its own with one module, `app`. People sign in, see what ends next and their cars, from the service `garage` or, without a connection, from the phone, and add, change and archive cars.

| Question | Answer |
| --- | --- |
| What is on the screen | One activity, `MainActivity`, that draws with Compose and Material 3 |
| Where the look comes from | `theme/` has the colours and sizes, `shared/` the parts of every page; [the design guide](design.md) says how to use them. The colours are written down here once more. `ThemeTest` compares them with `web/src/theme-colours.json`, which the web client makes from its theme, and the pipeline runs it when that list changes |
| How the app gets data | `./gradlew` makes calls and data classes from `api-management/used/garage-v1/openapi.yaml`, a copy of the offered contract, into `app/build/generated` (OpenAPI Generator, `generateGarageCalls` in `app/build.gradle.kts`); they never get into Git. `api/Calls.kt` is the only way to a service: `calls.ask(::CarsApi) { listCars() }`. The address and the token are handed in, and a call ends after 15 seconds |
| How somebody signs in | `signin/`. `Servers` reads `/app/config.json` of the server and finds its sign-in; `Provider` speaks OpenID Connect with the library AppAuth; `SignIn` is the only place with the tokens and says which `Step` the page shows. `SignIn.token()` is what `Calls` gets as its token. Signing out first gives the refresh token back, which AppAuth cannot do, so `Provider.revoke` does it; only after a 200 the browser opens. The browser comes back to `<applicationId>:/signed-in`, where `SignInAnswerActivity` lets only the answer through that the app waits for |
| What stays on the phone | The address of the server; the refresh token, [encrypted](decisions/0001-the-refresh-token-is-stored-encrypted.md), the name of the person and their number at the sign-in, not encrypted, all written by `Kept`; and what was read last, in the database `garage` (Room), not encrypted by the app, written by `KeptGarage`. Whatever a page keeps about the person has to go in `Kept.forgetPerson`. What somebody typed is in no file of the app: `shared/Place.kt` gives it to Android as the saved state of the page |
| Which build may call `http` | Only the network setting of the build says it (`src/debug`, `src/shrunk`); the page asks Android for it and has no rule of its own |
| What a failed call looks like | Always an `ApiProblem`: a code, the number of the request, whether trying again helps, and the names of the refused fields. `api/Sentences.kt` turns the code into a sentence; `shared/Problem.kt` shows it. The problem has no cause and holds no text of the server, because it can end in the log of the phone. The exceptions of the generated code do hold one, so nobody logs them |
| How a lost answer does no harm | A `Draft` has one key for one content: the same content again sends the same `Idempotency-Key`, a changed one another. The app never repeats a refused call by itself: OkHttp would do it after a 408 that asks for no wait and after a 503 with `Retry-After: 0`, and `Calls.kt` stops both |
| What happens when the service knows more than the app | A new field is ignored. A new word of a list is read as `unknown_default_open_api`. Never send that back: the service refuses it |
| Which languages | English in `res/values`, Bulgarian in `res/values-bg`; lint stops at a missing translation. The Android plugin makes the list for the settings of Android from these folders. A phone in a third language gets English, also in numbers and money |
| How a page is looked at without a phone | `PicturesTest` draws every part and page with Robolectric and Roborazzi, in five looks. It fails only for a text that is cut off; the rest is looked at. The pipeline keeps the pictures as `pictures-android-…` for 7 days |
| What may leave the phone | Nothing by accident: no backup and no copy to another phone, also not to an iPhone (`data_extraction_rules.xml` excludes every place for each kind of copy), and no `http`. `ReleaseManifestTest` reads these rules, and the manifest of the release after merging, because a library can change it |
| Which permissions | Only those that `ReleaseManifestTest` lists with a reason |
| Which versions | `gradle/libs.versions.toml` names them, `app/gradle.lockfile` holds all of the module. The build stops when the first asks for a higher version than the second. A lower one does not stop it: the build silently keeps the locked version until the lock file is written again. The plugins of Gradle are fixed by the first file only; what they bring along is not locked |
| Why a Kotlin plugin in `build.gradle.kts` | The Android plugin brings an older Kotlin, and Compose needs its compiler in the same version as Kotlin |
| What is checked | `./gradlew check`: the format (ktlint through Spotless), Android lint with every warning as an error, the tests, and the lowest share of tested lines (Kover, without the generated code). Three warnings of lint about newer versions are off, because they turn red without a change; Dependabot brings the updates |
| What the pipeline does | [`build-android.yml`](../../.github/workflows/build-android.yml) compares the wrapper with the published ones, runs the tests of `tools/`, then the same command, and keeps the test build and the pictures. A second job starts the shrunk app on an emulator |
| What runs on the emulator | Only what Robolectric cannot show, at most 10 tests; `EmulatorTestsTest` counts them. So far: the shrunk app starts, reads an answer, leaves nothing of a refused call in the log of the phone, and signs a person in and out through the browser of the image, with a refresh token locked by a key of the Android Keystore. For the last one `tools/emulator.mjs` runs `tools/played-volan.mjs` on the computer: the sign-in of the laptop, at ports that `adb reverse` leads to |
| Which build the emulator starts | `shrunk`: the release, with the key for trying out. Two differences: it has a page that makes a call (`TryCallsActivity`, only in `src/shrunk`), and it keeps the whole library of Kotlin and one class for tracing, because the tests run inside the app and need them (`emulator-app-rules.pro`). The test notices a removed class only when the start needs it, and never one of these. A class that another page or a tap needs, for example one called by its name, is not noticed: its rule for shrinking needs a proof of its own. For the calls it is `ShrunkCallsTest`, which opens that page and plays the server; so this build may call `http` too, but only `127.0.0.1` |
| Which phone | An image of Android without the services of Google, named in `tools/emulator.json`. `emulator.mjs check` fails when they are in it. The cache keeps the emulator until that file changes |
| Who says that the emulator was green | `tools/emulator.mjs` reads the report itself, because Gradle can be green after a crash ([lesson](../../docs/blueprint/lessons/ci/gradle-was-green-after-a-crash.md)) |
| How a release gets its app | [`release.yml`](../../.github/workflows/release.yml) hands the version from `CHANGELOG.md` to Gradle and builds from the tag. A second job has the key, in the environment `release`, and runs only `tools/ci/sign-app.mjs`: a library that Gradle runs could otherwise read the key. The script signs, compares the fingerprint with the expected one, and deletes the file of the key also after a failure |
| What the proof of origin says | That `release.yml` of this repository made the file. It names the commit on which the run was started; when the app was attached later by hand, that is a newer commit of `main` than the tag it was built from |
| Who looks for security faults | CodeQL, in the job `codeql (android)` of [`codeql.yml`](../../.github/workflows/codeql.yml). It builds the release with an older Kotlin, for [this reason](../../docs/debt/0001-codeql-reads-the-app-with-an-older-kotlin.md), and fails when a Kotlin file was not read |

## The pattern of a feature

`garage/` is the example. A feature is a folder with these parts, and each knows only the ones below it:

| Part | In `garage/` | What it does |
| --- | --- | --- |
| Page | `HomePage`, `CarPage`, `CarFormPage`, `ArchivedPage` | A function that gets everything it shows and what a person can do. It has no call and no clock, so a test and a picture need no server |
| Way between them | `GaragePages` | Which page is open, what is typed there (`Place`), the place in the list, and which day it is. This survives turning the phone |
| State | `Garage` | One object for the process. `home` and `car` say what to show: the data, when it was read, whether it is being read, and why it failed. It reads the phone first, then the service. `CarChanges` sends what a person wants changed, `CarLists` has the makes and models |
| Kept data | `KeptGarage` | The tables, a copy of the last answers |
| Call | `Calls` | The only way to the service |

Rules that hold for the next feature too:

- **`null` is not empty.** A list is `null` until the service said it once; a row in the table `reading` remembers that it did. Only an empty list may say "there is none"
- **A failure adds, it never removes.** The problem stands beside the data that was there before
- **What depends on today is not kept.** The table has the last day of a paper, or of a part that is not paid, `Days` counts from it
- **An answer belongs to its question.** A new question ends the one before, and `onOpen` changes the page only while it still shows that car
- **What is typed lives apart from what was read.** A `Draft` holds only the changed fields. When the service says something newer, the other fields follow it, because saving replaces everything
- **A page of the car grows from other folders.** `CarFeature` is the entry of a feature and its page. Each feature has a file of its own, such as `papers/PapersOfCar.kt`, which is null until the feature is built; `CAR_FEATURES` already names all five
- **The person is gone at once.** `Kept.forgetPerson` calls `KeptGarage.forget`: it stops the running questions, then closes and deletes the database. New tables go into the same database, so nobody can forget them
- **The copy may break.** Another form needs a higher `version`; the old tables are then thrown away, because the service has everything. This holds only while the app keeps nothing that the service does not have

Rules live in the services, never in the app ([decision](../../docs/decisions/0002-android-app-and-web-app.md)).
