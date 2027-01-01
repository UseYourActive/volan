---
date: 2027-01-01
---
# A record with an array compared the address and not the content

The picture of a car was a record with a `byte[]`. The `equals` that Java writes for a record compares an array only by its identity, so two equal pictures were different. Nothing compared them yet, so all tests were green, and only SonarCloud stopped the pull request (rule `java:S6218`), after the work was handed in.
**Rule:** a record with an array gets its own `equals`, `hashCode` and `toString`, with a test, as `PictureDO` has. The text names the size and never the content.
