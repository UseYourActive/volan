---
date: 2026-12-30
---
# Reports were accepted and never seen

Browsers sent their errors, the collector answered 200, and nothing was in the logs. The entries had no time, and the log store throws away what looks old, without a word.
**Rule:** The collector sets the time of what comes from outside. A way for logs or alarms is tested to its end: the test looks for the entry in the store.
