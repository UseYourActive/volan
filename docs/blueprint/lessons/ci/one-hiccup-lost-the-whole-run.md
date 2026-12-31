---
date: 2026-12-30
---
# One lost connection threw away a run of twenty minutes

A single request to an outside service, and one broken stream between two programs on the same machine, made everything red.
**Rule:** try a step that depends on a connection again, only that step and only for errors of the connection, at most a few times. A wrong result is never tried again.
