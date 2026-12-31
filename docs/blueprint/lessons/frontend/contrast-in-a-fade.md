---
date: 2026-12-30
---
# An accessibility check measured a colour in the middle of a fade

The finished page was fine.
The fade of a dialog begins one frame after the dialog is there, so a look at once finds no animation and scans too early.
**Rule:** wait until all animations have ended before the scan, and believe an empty list only after two frames.
