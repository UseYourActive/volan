---
date: 2026-12-31
---
# One artifact came without its folder

`actions/download-artifact` with a `pattern` gives each artifact a folder with its name, but when exactly one fits, its files land directly in `path`. A change of one part alone would have lost its coverage. It was found in the source of the action, not in a run.
**Rule:** whoever reads artifacts by a pattern also tries none and exactly one, and makes the missing folder when there is one.
