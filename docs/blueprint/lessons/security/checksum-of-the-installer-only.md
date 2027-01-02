---
date: 2026-12-31
---
# The checksum would have covered only the installer

The small program of a vendor loaded the real one (66 MB) on its first start and ran it without comparing anything: a played server could have handed it any program, and our checksum of the small file would have stayed right.
Then it happened again one step later: the real program was compared, but one of its commands loaded another program (79 MB) and started that unchecked. Two reviewers found it; our report named only the size.
**Rule:** before a checksum is trusted, watch what the file loads when it starts, and with every command that is allowed. The checksum belongs to each file that does the work; a command that loads another one is left out.
