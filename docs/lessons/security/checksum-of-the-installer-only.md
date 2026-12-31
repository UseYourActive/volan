---
date: 2026-12-31
---
# The checksum would have covered only the installer

The small file `android` that Google offers loads the real program (66 MB) on its first start and runs it without comparing anything: a played server could hand it any program. Our checksum of the small file would have stayed right.
**Rule:** before a checksum is trusted, watch what the file loads when it starts. The checksum belongs to the file that does the work, as in `android/tools/android-cli.mjs`.
