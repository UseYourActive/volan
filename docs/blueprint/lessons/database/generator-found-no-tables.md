---
date: 2026-12-30
---
# The class generator found no tables and said nothing

The path of the scripts contained `..`, which its search does not follow. The build failed only later, with fifty errors about classes that do not exist.
**Rule:** give generators paths without `..`, and look first at how much they read when generated classes are missing.
