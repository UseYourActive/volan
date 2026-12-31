---
date: 2026-12-30
---
# Two pushes of one run met in the same second

A saving script and the last step pushed the same branch, one was refused, and the run ended red although its work was there.
**Rule:** everything that writes to one branch shares one lock.
