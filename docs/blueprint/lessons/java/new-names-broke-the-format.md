---
date: 2026-12-30
---
# A renamed project failed its format check

Longer package names changed the order of imports and the length of lines, although nobody had touched the code.
**Rule:** run the formatter once after every rename, before the first build.
