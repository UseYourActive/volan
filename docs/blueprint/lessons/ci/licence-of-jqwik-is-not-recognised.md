---
date: 2026-12-31
---
# The licence of jqwik is allowed, and the dependency review still refused it

`jqwik` has the licence EPL-2.0, which `.github/dependency-review.yml` allowed, but the data of GitHub called it `LicenseRef-bad-non-standard`, for 1.9.3 and for newer versions. It showed only when a pull request added the library: the review judges what is new, never what is there already.
**Rule:** write property tests with JUnit and fixed seeds, as [the rules for tests](../../rules/tests.md) say; no exception was made for `jqwik`. Where licences are checked, look whether the review knows that of a new library before a test needs it (`gh api repos/<owner>/<repository>/dependency-graph/compare/<base>...<head>`).
