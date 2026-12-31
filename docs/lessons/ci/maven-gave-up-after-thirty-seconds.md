---
date: 2026-12-31
---
# Maven gave up after thirty seconds

Maven Central answered 429, and `build-garage / test` and later `build-commons / test` failed before a test had started. Maven does try again, but by default only 3 times within 30 seconds, and only for 429 and 503, not for 500, 502 and 504.
**Rule:** `.mvn/maven.config` at the top sets 6 new tries within 105 seconds for all of them, and `tools/ci/maven-patience.test.mjs` counts the requests. Before you say that a tool does not try again, count its requests against a server that refuses.
