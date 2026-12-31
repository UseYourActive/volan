---
date: 2026-12-30
---
# A class copied into three services failed the quality gate

All tests passed, but a quarter of the new lines were duplicates.
**Rule:** code that several services need goes into the shared library. Never exclude it from the check.
