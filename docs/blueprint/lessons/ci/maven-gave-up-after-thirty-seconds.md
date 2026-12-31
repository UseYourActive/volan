---
date: 2026-12-31
---
# Maven gave up after thirty seconds

Maven Central answered 429, and two builds failed before a test had started. Maven does try again, but by default only 3 times within 30 seconds, and only for 429 and 503, not for 500, 502 and 504.
**Rule:** give Maven 6 new tries within 105 seconds for all of them: `-Daether.connector.http.retryHandler.count=6` and `-Daether.connector.http.retryHandler.serviceUnavailable=429,500,502,503,504`, one per line in `.mvn/maven.config` at the top. Before you say that a tool does not try again, count its requests against a server that refuses.
