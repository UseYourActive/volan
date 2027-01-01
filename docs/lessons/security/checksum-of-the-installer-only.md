---
date: 2026-12-31
---
# The checksum would have covered only the installer

The small file `android` that Google offers loads the real program (66 MB) on its first start and runs it without comparing anything: a played server could hand it any program. Our checksum of the small file would have stayed right.
Then it happened again one step later: the real program was compared, but its command `analyze` loaded another program (79 MB) and started that unchecked. Two reviewers found it; our report named only the size.
**Rule:** before a checksum is trusted, watch what the file loads when it starts. Watch every command that is allowed, not only the first start. The checksum belongs to each file that does the work; a command that loads another one is left out, as in `android/tools/android-cli.mjs`.
