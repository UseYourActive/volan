# android

The Android app. The [start file of the project](../AGENTS.md) holds here too. Commands and paths on this page are for the folder `android/`; commands with `tools/checks` run in the root folder. On Windows it is `gradlew` instead of `./gradlew`.

## Commands

| What | Command |
| --- | --- |
| Format, lint, tests that need no emulator, tested lines, and the app | `./gradlew check assembleDebug` |
| Put the code into its usual form | `./gradlew spotlessApply` |
| Only the tests that need no emulator | `./gradlew testDebugUnitTest` |
| The shrunk app on an emulator, as in the pipeline | `node tools/emulator.mjs` ([what it needs](README.md#start-it-on-an-emulator)) |
| Does a release install over the one before, on an emulator | `node tools/update.mjs` |
| Tests of the scripts, also of signing | `node --test "tools/*.test.mjs"` |
| Only Android lint | `./gradlew lintDebug` |
| Which lines no test runs | `./gradlew koverHtmlReportDebug` |
| Write the lock file again after a changed library | `./gradlew :app:dependencies --write-locks` |

## Read

- [What it is and how to start it on a phone](README.md)
- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)

## Playbooks

Open the one that fits the work; each ends with the check to run.

- [Playbook: a library of the app comes or changes](agents/playbooks/library.md)
