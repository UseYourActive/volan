---
date: 2026-12-30
---
# The read-only database user could still write

Commands of the client program and a second statement in the same call got around the read-only setting.
**Rule:** send untrusted SQL as one statement inside a read-only transaction that is rolled back, and test every way around it.
