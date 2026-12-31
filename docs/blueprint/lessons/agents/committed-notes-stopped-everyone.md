---
date: 2026-12-30
---
# One committed notes file stopped every agent

Working notes were committed by accident. Git refused to switch branches, each run crashed before its agent began and was started again at once, 900 times in four hours.
**Rule:** never use `git add -f`. Whatever restarts work needs a growing pause and an alarm.
