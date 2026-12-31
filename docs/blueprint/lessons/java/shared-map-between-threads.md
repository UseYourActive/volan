---
date: 2026-12-30
---
# A plain map was shared between threads

The registry of circuit breakers could lose entries under load.
**Rule:** state shared by requests uses a concurrent map, or no state at all.
