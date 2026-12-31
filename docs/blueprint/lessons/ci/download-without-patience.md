---
date: 2026-12-30
---
# One refused download turned a change red

A package server answered "too many requests" once, and four tries within seven seconds were not enough.
**Rule:** downloads try again on 429, 5xx and lost connections, with growing pauses over at least half a minute.
