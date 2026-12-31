---
date: 2026-12-30
---
# The filter of slow jobs missed a script that another script calls

A change of the inner script left out the only job that tests it.
**Rule:** follow the scripts a job calls before listing what it never reads. Unknown files count as read.
