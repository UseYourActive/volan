---
date: 2026-12-31
---
# A new script started a program through `PATH`

`spawnSync('docker', …)` takes the first `docker` of any folder in `PATH`, also of one where every program can write. SonarQube reports it (S4036), and one such line in new code makes the quality gate red. The older scripts do the same, so copying from them brings it back; the quick check does not see it.
**Rule:** a new script starts a program by its full path from a fixed list of system folders, and says where it looked when none has it. `docker()` in `tools/checks/actionlint.mjs` shows how; node itself is `process.execPath`.
