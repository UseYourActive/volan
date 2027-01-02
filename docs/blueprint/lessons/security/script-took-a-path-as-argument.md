---
date: 2027-01-01
---
# A new script took the path of a file as an argument

A script of the agents got the path of a file, read it, and wrote it and a download next to it. SonarQube reports every path from the command line that reaches a read or a write (S8707), and one such line in new code makes the quality gate red. The quick check does not see it.
**Rule:** a new script reads its input from the standard input and prints its result; the workflow says which files these are. What it must keep goes into a folder it makes itself with `mkdtempSync`. `tools/orchestrator/fetch-servers.mjs` of the devtools shows how.
