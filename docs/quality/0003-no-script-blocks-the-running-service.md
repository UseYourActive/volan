---
status: accepted
date: 2026-12-31
characteristic: reliability
---
# No database script waits more than 5 seconds for a table

## Scenario

| Part | |
| --- | --- |
| Who or what starts it | A deploy with a new database script |
| What happens | The script needs a table that somebody uses at this moment |
| Which part is meant | The scripts in `db-migration/` of every service |
| Under which conditions | The old version of the service runs and is used |
| What the system does | The script gives up, and the questions that waited behind it are answered. A script with a statement that is known to hold a table for long does not reach `main` |
| Measure | Waits at most 5 seconds each time it needs a table (`lock_timeout`); no single statement runs longer than 5 minutes (`statement_timeout`) |

## Why this number

PostgreSQL lets every later question wait behind a script that waits for a table, also those that would not disturb each other. 5 seconds is a slow page and no outage. Most changes of a table take milliseconds once they have it; 5 minutes leave room for filling a column or building an index. Both are assumed, until we have measured a real deploy.

## How it is measured

**While the script runs:** `db-migration/callbacks/afterConnect.sql` sets both limits on each connection of Flyway, and only there. `ScriptLimitsTest` in the service garage holds a table of a real PostgreSQL, and expects that the script ends with a fault, that a later question is answered while the table is still held, and that a connection of the service has neither limit.

**Before it reaches `main`:** the check `migrations` reads every script that is new in a pull request with [squawk](https://squawkhq.com/docs/rules) 2.77.0, a free program (Apache 2.0) pinned by its digest. It needs Docker; without it the check says so and does not pass. Scripts on `main` are not looked at, because they may not be changed any more.

## Which rules are on

Every rule that squawk has on by default, 48 of 52. `tools/checks/migrations.test.mjs` has an example that each of them refuses.

| Kind | Rules | Why |
| --- | --- | --- |
| Holds a table for long | an index without `CONCURRENTLY`, also dropping and rebuilding it; `CHECK`, foreign key, `UNIQUE` or primary key in one step; `SET NOT NULL`; another type for a column; a default that is computed for each row; `VACUUM FULL`; detaching a partition | Reading or writing waits until the whole table was read or written again |
| Breaks the version that still runs | dropping or renaming a table, a column, a view or anything else; dropping a default, a constraint or `NOT NULL`; another schema; `TRUNCATE … CASCADE`; a required column without a default | During a deploy the old version still uses it |
| Cannot be repeated or ends half done | a transaction of its own; `CONCURRENTLY` beside other statements; a statement outside a transaction that fails the second time | Flyway puts each script into a transaction, except one with `CONCURRENTLY` |
| Hard to repair later | `CHAR`, `SERIAL`, `SMALLINT`, a time without its zone, names that are too long, a column set twice, domains with a constraint, a new value of an enum without its place | A type is cheap to choose and expensive to change |

Off, in `tools/checks/squawk.toml`:

| Rule | Why |
| --- | --- |
| `prefer-text-field` | A `VARCHAR` with a length is our way: the table refuses what the contract refuses |
| `prefer-bigint-over-int` | Money in cents and kilometres fit |
| `require-lock-timeout`, `require-statement-timeout` | Set once for all scripts, see above |

**An exception** stands in the line above its statement and names the rule and the reason: `-- squawk-ignore ban-drop-table -- <reason>`. The check refuses one without a reason and one for a whole script.

**What it does not see:** statements inside `DO $$ … $$` or a function, how large a table is, a script that holds a table for long after it got it, and a script that changes the limits for itself with `SET`. For these the review looks.

**What the limits do not stop:** the 5 minutes hold for each statement, not for the script. In a transaction a table stays locked until the last statement has ended, so the time of several statements adds up, and a script can hold a table for longer than 5 minutes. So a script that changes a table in use does only that, and slow work, such as filling a column, gets a script of its own.

## Result

| Date | Value | Conditions |
| --- | --- | --- |
| 2026-12-31 | The script ends after 5 seconds, the waiting question is answered then | `ScriptLimitsTest`, PostgreSQL 19 |
| 2026-12-31 | 2.8 s with the download of squawk, 0.2 s without | Check `migrations` with one new script |

## When it is missed

A script that gave up in its transaction, which is the usual case, changed nothing, and the job tries it again, up to twice.

A script with `CONCURRENTLY` runs without a transaction, and trying again does not help. An index that gave up while it was built stays behind and is not valid, and Flyway notes the script as failed and refuses every further run. Somebody has to remove the index and run `flyway repair` first.

When it gives up every time, find who holds the table so long, or cut the script into smaller ones; the limit stays. The steps for both cases are in the [playbook](../../services/garage/agents/playbooks/database-change.md) of the service.
