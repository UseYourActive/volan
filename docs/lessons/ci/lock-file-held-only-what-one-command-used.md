---
date: 2026-12-31
---
# The lock file held only what one command used

`./gradlew check --write-locks` was green, and so was every `check` after it. `:app:dependencies` and the report of tested lines failed with "is locked but does not have lock state", because Gradle writes only the configurations that the command resolves.
**Rule:** write the lock file with the command that resolves everything (`./gradlew :app:dependencies --write-locks`), and try it with another task than the one that wrote it.
