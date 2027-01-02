# Database

PostgreSQL, Flyway for the tables, jOOQ for the queries. jOOQ generates its classes from the Flyway scripts, so a wrong column name does not compile.

| Rule | Why | Checked by |
| --- | --- | --- |
| A merged script is never changed; a new one follows | Environments already ran it | `migrations` |
| A new script has a higher version than every script on `main` in `common` and in its own folder | A database that ran the higher one does not run the lower one | `migrations` |
| The first line of a script says why | Nobody remembers in a year | `migrations` |
| Scripts can run twice (`IF [NOT] EXISTS`) | A half-finished run can be repeated | `migrations` |
| A new `NOT NULL` column has a default, or is added, filled and then limited in two steps | It fails on a table with rows | `migrations` |
| Add, fill, remove: the removal comes in a later release | The old version still runs during the deploy | review |
| Nothing with data is dropped without a written plan | It cannot be undone | review |
| No script holds a table in use for long; indexes with `CONCURRENTLY` in a script of their own | Everybody else waits behind it | `migrations`, with squawk |
| Large tables are changed in batches | No long lock | review |
| Scripts run as a job before the new version starts, with a user of their own; the service may not change tables | One place changes the schema | deploy |
| A table belongs to one feature, one class holds its queries | One owner | architecture test |
| Tests use PostgreSQL, never another database | It behaves differently | service template |
| A unique index decides about duplicates, not a look before | Two copies look at the same time | review |
| Belongs together: one transaction. Independent: one each | No half state, and one fault does not stop the rest | review |
| No call to an outside system inside a transaction | A slow partner holds the connection | review |

## Scripts while the service is used

PostgreSQL lets every later question wait behind a script that waits for a table. Two things prevent it:

- **While the script runs:** `db-migration/callbacks/afterConnect.sql` of the service sets two limits for the connections of Flyway: at most 5 seconds of waiting for a table, and 5 minutes for one statement. `ScriptLimitsTest` proves them. They hold for each wait and each statement, not for the whole script.
- **Before it reaches `main`:** the check `migrations` reads each new script with [squawk](https://squawkhq.com/docs/rules), started with Docker. It refuses what locks a table for long, breaks the version that still runs, or ends half done. `tools/checks/squawk.toml` says which rules are off and why, and `tools/checks/migrations.test.mjs` has an example that each of the others refuses.

An exception stands in the line above its statement, with the rule and the reason: `-- squawk-ignore ban-drop-table -- <reason>`. The check refuses one without a reason, and one for a whole script. Squawk does not know how large a table is, and does not see what a script does with `SET` to its own limits: for these the review looks.

Where jOOQ does not fit, plain JPA with an `EntityManager` is allowed. One table is written by one of the two, never by both.
