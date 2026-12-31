---
date: 2026-12-30
---
# A cache key ignored what the jobs fetch

The key covered only the build files, so an old entry was never replaced after a new script began to fetch more.
**Rule:** a cache key covers every file that decides what goes into the cache.
