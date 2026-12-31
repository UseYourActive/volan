---
date: 2026-12-31
---
# The licence of jqwik is allowed, and the dependency review still refused it

`jqwik` has the licence EPL-2.0, which `.github/dependency-review.yml` allows. The data that GitHub uses calls it `LicenseRef-bad-non-standard`, for 1.9.3 and also for newer versions, so writing the version down does not help. It showed only when a pull request added the library again: the review judges what is new, never what is there already.
**Rule:** before a test needs a new library, look whether the review knows its licence (`gh api repos/<owner>/<repository>/dependency-graph/compare/<base>...<head>`). If not, write the property with JUnit and fixed seeds, as in `FillConsumptionBAPropertiesTest`. An exception in the list of licences is decided by a person, not in the pull request that it unblocks.
