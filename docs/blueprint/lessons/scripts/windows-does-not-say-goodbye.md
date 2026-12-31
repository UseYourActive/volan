---
date: 2026-12-30
---
# A container stayed after every test run on Windows

Windows ends a program without a signal, so the part that cleans up never ran.
**Rule:** Clean up at the start too: remove what an earlier run left, by its name. Do not rely on SIGTERM.
