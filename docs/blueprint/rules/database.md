# Database

PostgreSQL, Flyway for the tables, jOOQ for the queries. jOOQ generates its classes from the Flyway scripts, so a wrong column name does not compile.

| Rule | Why | Checked by |
| --- | --- | --- |
| A merged script is never changed; a new one follows | Environments already ran it | `migrations` |
| The first line of a script says why | Nobody remembers in a year | `migrations` |
| Scripts can run twice (`IF [NOT] EXISTS`) | A half-finished run can be repeated | `migrations` |
| A new `NOT NULL` column has a default, or is added, filled and then limited | It fails on a table with rows | `migrations` |
| Add, fill, remove: the removal comes in a later release | The old version still runs during the deploy | review |
| Nothing with data is dropped without a written plan | It cannot be undone | review |
| Large tables are changed in batches, indexes with `CONCURRENTLY` in a script of their own | No long lock | review |
| Scripts run as a job before the new version starts, with a user of their own; the service may not change tables | One place changes the schema | deploy |
| A table belongs to one feature, one class holds its queries | One owner | architecture test |
| Tests use PostgreSQL, never another database | It behaves differently | service template |
| A unique index decides about duplicates, not a look before | Two copies look at the same time | review |
| Belongs together: one transaction. Independent: one each | No half state, and one fault does not stop the rest | review |
| No call to an outside system inside a transaction | A slow partner holds the connection | review |

Where jOOQ does not fit, plain JPA with an `EntityManager` is allowed. One table is written by one of the two, never by both.
