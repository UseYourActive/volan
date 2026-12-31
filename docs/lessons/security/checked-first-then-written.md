---
date: 2026-12-31
---
# A file was checked first and written afterwards

A new script asked with `existsSync` whether a report was there, then read and wrote it by its name. Between two of these steps the name can become another file. CodeQL reported it (`js/file-system-race`) only on the pull request, soon after the same finding had been repaired elsewhere.
**Rule:** a script does not ask first. It opens the file once, reads and writes through that open file, and treats `ENOENT` as "not there", as `rewrite` in `tools/ci/sonar.mjs` does.
