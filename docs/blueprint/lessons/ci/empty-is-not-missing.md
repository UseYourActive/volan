---
date: 2026-12-30
---
# An empty setting won over the default

A tool passed a setting on although nobody had set it, so it was there and empty. The default for tests was not used, and no test could start.
**Rule:** when a default is ignored, look for a variable that exists without a value. Set such a variable, or remove it, before the program starts.
