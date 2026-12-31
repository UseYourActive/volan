---
date: 2026-12-31
---
# The local cluster did not start on the machine of an agent

There `safe.bareRepository` is `explicit`, so git refuses a bare repository it only finds in the current folder, also one we made ourselves.
**Rule:** a script names a bare repository with `--git-dir` and does not rely on the current folder.
