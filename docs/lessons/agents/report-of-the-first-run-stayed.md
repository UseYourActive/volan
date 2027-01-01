---
date: 2027-01-01
---
# The report of the first run stayed in the pull request

After a review a command was taken out of `android/tools/android-cli.mjs`, and the run handed in a new summary. The text of the pull request still said "keep" for that command: for an open pull request `openPr()` in `tools/orchestrator/finish.mjs` replaces only the table of the criteria, and the builder itself may only read. The new proof then pointed to a section that said the opposite, and three reviewers refused work whose code was right.
**Rule:** before handing in work on an open pull request, read its text with `gh pr view <number>`. What is no longer true there is corrected in the proof of the criterion, in full and saying that it replaces the older text. A proof never says what the text contains without having read it.
