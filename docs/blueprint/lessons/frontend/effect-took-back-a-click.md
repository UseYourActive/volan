---
date: 2026-12-30
---
# An effect took back the first click

It set the state again after the page had been drawn.
**Rule:** do not set state again in an effect when it can be computed while drawing. A test that fails now and then points at a real race first.
