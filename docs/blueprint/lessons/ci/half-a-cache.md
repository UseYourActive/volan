---
date: 2026-12-30
---
# A half cache made every job download

A job that builds only a part saved the cache first, and the others found it incomplete and were blocked for too many requests.
**Rule:** only a job that needs everything saves a shared cache; the others only read it.
