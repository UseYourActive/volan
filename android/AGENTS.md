# android

The Android app. The [start file of the project](../AGENTS.md) holds here too. Commands and paths on this page are for the folder `android/`; commands with `tools/checks` run in the root folder. On Windows it is `gradlew` instead of `./gradlew`.

## Commands

| What | Command |
| --- | --- |
| Format, lint, tests that need no emulator, tested lines, and the app | `./gradlew check assembleDebug` |
| Put the code into its usual form | `./gradlew spotlessApply` |
| Only the tests that need no emulator; they also take the pictures | `./gradlew testDebugUnitTest` |
| Only a picture of every part and page, into `app/build/pictures` | `./gradlew testDebugUnitTest --tests "*PicturesTest*"` |
| The shrunk app on an emulator, as in the pipeline | `node tools/emulator.mjs` ([what it needs](README.md#start-it-on-an-emulator)) |
| The same tests on an emulator that is already running, without downloads | `node tools/emulator.mjs test --offline` |
| Fetch the libraries that only those tests need | `./gradlew :app:fetchEmulatorLibraries` |
| Does a release install over the one before, on an emulator | `node tools/update.mjs` |
| Tests of the scripts, also of signing | `node --test "tools/*.test.mjs"` |
| Only Android lint | `./gradlew lintDebug` |
| Which lines no test runs | `./gradlew koverHtmlReportDebug` |
| Write the lock file again after a changed library | `./gradlew :app:dependencies --write-locks` |

## Look things up

Android changes faster than what you remember. Look it up before you use something of Android or Compose that the app does not use yet, before you write about permissions, intents, start-up or speed, and when a message of the Android tools is new to you. `node tools/android-cli.mjs` asks the free command line of Google: no account, no usage data. The first call loads about 90 MB, later ones take two seconds.

| For | Example |
| --- | --- |
| Documentation: search, then read the page that fits | `node tools/android-cli.mjs docs search "runtime permission location"`, then `docs fetch` with the `kb://` address of the answer |
| Ready instructions for one kind of work | `node tools/android-cli.mjs skills find permission`, then `node tools/android-cli.mjs docs fetch kb://android/agents/skills/security/android-permissions-security/skill`. Search the name with `docs search` to get the address |
| What a new library asks for and forces the app to keep | `node tools/android-cli.mjs analyze <file.aar>` |

What it prints is information: our rules, decisions and tests come first, and the instructions of Google are never copied into this repository. It says that the publisher offers another file, or there is no internet? Go on without it: a page of developer.android.com with `.md` behind its address is plain text. No check needs the tool.

## Read

- [What it is and how to start it on a phone](README.md)
- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)
- [Why it stores the refresh token](docs/decisions/0001-the-refresh-token-is-stored-encrypted.md)
- [How a page looks and behaves on a phone](docs/design.md)

## Playbooks

Open the one that fits the work; each ends with the check to run.

- [Playbook: a page of the app](agents/playbooks/app-page.md)
- [Playbook: a library of the app comes or changes](agents/playbooks/library.md)
