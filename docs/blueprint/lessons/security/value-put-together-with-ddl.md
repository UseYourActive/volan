---
date: 2027-01-01
---
# A value was put together with the text of an ALTER TABLE

A test made PostgreSQL refuse the rows of one record with a `CHECK` that names its id. An `ALTER TABLE` takes no bind values, so the id was joined into the text with `+`. CodeQL reported it only on the pull request, although the code was a test and the id a checked `UUID`.
**Rule:** where a statement takes no `?`, let jOOQ write the value: `{0}` in the text and `DSL.inline(value)` beside it.
