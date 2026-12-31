---
date: 2026-12-30
---
# The automation stopped twice because no requests to GitHub were left

Reading every ticket and pull request one by one used all 5,000 requests of an hour, and the step that keeps everything alive failed too.
**Rule:** read lists in one question, log how many requests are left, and let the step that restarts the rest try again until it works.
