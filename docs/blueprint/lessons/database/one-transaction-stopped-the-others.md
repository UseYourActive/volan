---
date: 2026-12-30
---
# One failing part could stop the others

All shared one transaction, and catching the error does not save it.
**Rule:** independent work gets its own transaction, and the test lets a database call fail.
