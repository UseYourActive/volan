---
date: 2026-12-30
---
# A short database outage would have restarted every copy

The check for "alive" also asked other systems.
**Rule:** "alive" looks only at the process itself; "ready" may look at the database.
