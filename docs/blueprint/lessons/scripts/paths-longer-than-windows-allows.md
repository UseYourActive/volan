---
date: 2026-12-30
---
# Git could not write a file on Windows

Paths over 260 characters fail. A deep folder plus a Java package is enough, and the receiving side of a push has a setting of its own.
**Rule:** set `core.longpaths` in every repository a script makes, also in bare ones.
