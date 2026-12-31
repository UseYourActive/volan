---
date: 2026-12-30
---
# Tests were red only in agent sessions

They set `GITHUB_REPOSITORY`, but the session had `TARGET_REPOSITORY`, which wins over it.
**Rule:** a test that sets a variable of the environment also deletes those that win over it.
