---
date: 2026-12-31
---
# A new script started a program through `PATH`

`spawnSync('docker', …)` takes the first `docker` of any folder in `PATH`, also of one where every program can write. SonarQube reports it (S4036), and one such line in new code makes the quality gate red. The older scripts do the same, so copying from them brings it back; the quick check does not see it. The first repair still listed `/usr/local/bin`, which on the runners of GitHub everybody can write to.
**Rule:** a new script starts a program by its full path from a fixed list of folders, without those where everybody can write (`stat -c %A <folder>` on the runner), and says where it looked when none has it. `docker()` in `tools/checks/actionlint.mjs` shows how; node itself is `process.execPath`.
