---
date: 2026-12-30
---
# A guard fell after the first round of the loop

The flag against double reading was reset inside the loop instead of after it.
**Rule:** a guard is released where the guarded work ends, and a test runs two rounds.
