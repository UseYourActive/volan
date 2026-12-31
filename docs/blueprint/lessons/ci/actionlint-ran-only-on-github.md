---
date: 2026-12-31
---
# A workflow was checked here and still red on GitHub

The quick check passed, but the build of the devtools was red: actionlint refused a variable without quotes. Only that build starts actionlint. The repair changed the workflow again, and with it the key of the cache that had just been saved.
**Rule:** after a change in `.github/workflows/`, run the `docker run … actionlint` command from the build of the devtools before you commit. An option that may be empty is written `${OPTION:+"$OPTION"}`.
