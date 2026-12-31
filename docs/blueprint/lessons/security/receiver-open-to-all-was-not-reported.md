---
date: 2026-12-31
---
# A receiver open to other apps was not reported

CodeQL had read the Kotlin file of an Android app and still found nothing. It completes a short name like `.OpenReceiver` with the attribute `package` of the manifest, and the app had none because its name stands in `namespace` of the Gradle build. So no class counted as open to other apps.
**Rule:** try a new scan with a fault built in on purpose; a count of the files it read is not enough. For an app, write the merged manifest with the full names before the analysis.
