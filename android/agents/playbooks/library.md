# Playbook: a library of the app comes or changes

Open this when a ticket needs a new library or another version.

## Steps

1. Is it needed? Nothing may depend on the services of Google on the phone ([limits](../../../docs/architecture/02-limits.md)).
2. Name and version go into `gradle/libs.versions.toml`, the use into `app/build.gradle.kts`. Libraries of Compose get no version: the BOM decides it.
3. Write the lock file again with the command below and read what changed in `app/gradle.lockfile`: which libraries came along?
4. A test for the manifest fails? The library asks for a permission or changes a setting. Add the permission with its reason to `ReleaseManifestTest`, or remove it in the manifest with `tools:node="remove"`.

## Commands

```bash
./gradlew :app:dependencies --write-locks                              # not with check: that writes only the part it uses
./gradlew :app:dependencies --configuration releaseRuntimeClasspath    # who brings what
```

## Known mistakes

- The lock file forgotten after going to a higher version: the build stops, mostly with "dependency lock state".
- The lock file forgotten after going back to a lower version: the build stays green and still uses the higher, locked one. Look into `app/gradle.lockfile` whether your version stands there.
- "No cached version of … available for offline mode" in the job `emulator`: the job works offline with the cache that the job `app` saved, and `app` never fetched this library. The message names the configuration that needs it, mostly after a new version of a plugin. Add that configuration to `fetchEmulatorLibraries` in `app/build.gradle.kts`; do not take `--offline` away. The same task fails with the name of a configuration that no longer exists.
- A known hole hidden in `.trivyignore`, although a newer version exists. Look first which configuration of the lock file has it: `androidLintTool` is only the tool, not the app; so are `ksp…ProcessorClasspath` and `_agp_internal_…_kspClasspath`, which write code during the build. A fixed version is forced there in `app/build.gradle.kts`.

## Check

`./gradlew check assembleDebug`, without `--write-locks`.
