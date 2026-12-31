---
date: 2026-12-30
---
# Two saves at once stored both lists

Deleting all rows and inserting new ones does not see what another transaction inserts meanwhile.
**Rule:** take a lock first, save in one transaction what belongs together, and test with two threads.
