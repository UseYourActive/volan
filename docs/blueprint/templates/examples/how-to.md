---
checked: 2026-12-30
---
# How to go back to the version before

**When:** a deploy causes errors that a setting cannot stop · **You need:** the right to merge in `gitops`

1. Open the last pull request of the service in `gitops` and choose "Revert". The checks run, and it merges.
2. Watch the service in Argo CD until it says "Healthy".

**It worked when:** the smoke test is green and the error rate is as before.
**If it did not:** look whether the release removed a column. Then going back is not possible, and a repair goes forward.
