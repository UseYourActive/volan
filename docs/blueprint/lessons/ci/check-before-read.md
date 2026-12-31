---
date: 2026-12-30
---
# A file was checked before it was read

Between the check and the read the file can change, and a security scanner reports it.
**Rule:** read, and treat a failed read as "not there".
