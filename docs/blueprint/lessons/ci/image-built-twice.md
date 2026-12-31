---
date: 2026-12-30
---
# A test built an image in 28 seconds that was already built in 3

The test library used another builder that knew none of the finished layers.
**Rule:** build an image once, with the normal command, and let tests use it. Read the times inside the longest step before moving steps.
