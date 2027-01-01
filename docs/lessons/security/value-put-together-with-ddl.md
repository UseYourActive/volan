---
date: 2027-01-01
---
# A value was put together with the text of an ALTER TABLE

A test lets PostgreSQL refuse the rows of one paper with a `CHECK` that names its id. An `ALTER TABLE` takes no bind values, so the id was joined into the text with `+`. CodeQL reported it only on the pull request ("Query built by concatenation with a possibly-untrusted string"), although the code is a test and the id went through `UUID.fromString`.
**Rule:** where a statement takes no `?`, let jOOQ write the value: `{0}` in the text and `DSL.inline(value)` beside it, as `whileNoReminderCanBeMadeFor` in `services/garage/app/src/test/java/com/volan/garage/testing/Database.java` does.
