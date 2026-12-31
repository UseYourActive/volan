---
date: 2026-12-31
---
# The licence of jqwik is allowed, and the dependency review still refused it

`jqwik` has the licence EPL-2.0, which `.github/dependency-review.yml` allows, but the data of GitHub calls it `LicenseRef-bad-non-standard`, for 1.9.3 and for newer versions. It shows only when a pull request adds the library: the review judges what is new, never what is there already.
**Rule:** before a test needs a new library, look whether the review knows its licence (`gh api repos/<owner>/<repository>/dependency-graph/compare/<base>...<head>`). If not, write the property with JUnit and fixed seeds. A person decides about an exception, not the pull request that it unblocks.
