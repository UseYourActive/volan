---
date: 2026-12-31
---
# A workflow was checked here and still red on GitHub

`node tools/checks/quick.mjs` passed, but `build-devtools / test` was red: actionlint refused an unquoted `$OFFLINE` in `build-android.yml` (SC2086). Only that job starts actionlint; the quick check does not. The repair changed the workflow file, which is part of the key of the Gradle cache, so the cache just saved was worth nothing.
**Rule:** after a change in `.github/workflows/`, also run the `docker run … actionlint` command of `build-devtools.yml` before you commit. An option that may be empty is written `${OPTION:+"$OPTION"}`.
