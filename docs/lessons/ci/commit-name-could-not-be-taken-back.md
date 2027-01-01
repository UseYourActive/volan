---
date: 2026-12-31
---
# A commit with a wrong name could not be taken back

A small commit was called `style(…)`. The check `commits` knows only feat, fix, docs, refactor, perf, test, build, ci, chore and revert, and it ran after the commit. By then the branch had been pushed, and a run pushes every two minutes and never with force. So the name could not be repaired in that run, although the code was right.
**Rule:** judge a name before the commit is made, not after it. The hook `.githooks/commit-msg` does so with the types of `tools/checks/commits.mjs`; on your own computer `git config core.hooksPath .githooks` switches it on. A change of the form only is `chore` or `refactor`.
