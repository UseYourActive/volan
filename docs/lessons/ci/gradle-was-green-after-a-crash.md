---
date: 2026-12-31
---
# Gradle was green although the app had crashed on the emulator

Shrinking had removed a class that the test runner shares with the app, so no test ran. The report said "Process crashed", but `connectedShrunkAndroidTest` (Android plugin 9.5.3) ended with "BUILD SUCCESSFUL". It was noticed only because a fault built in on purpose was green too.
**Rule:** a job that starts tests somewhere else reads their report and is green only when at least one passed and none failed. Build a fault in once before you believe a new check.
