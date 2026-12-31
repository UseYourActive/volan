---
date: 2026-12-31
---
# A commit with a wrong name could not be taken back

A small commit was called `style(…)`. The check `commits` knows only feat, fix, docs, refactor, perf, test, build, ci, chore and revert, and it ran after the commit. By then the branch had been pushed, and a run pushes every two minutes and never with force. So the name could not be repaired in that run, although the code was right.
**Rule:** look at the types in `tools/checks/commits.mjs` before the first commit; a change of the form only is `chore` or `refactor`. After each commit run `node tools/checks/run.mjs --base origin/main` at once: until the next push `git commit --amend` still repairs the name.
