# Playbook: a database change

Open this when a ticket adds or changes a table, a column or stored data. Follow the steps exactly; the rules are in [database](../../../../docs/blueprint/rules/database.md).

## Steps

1. Look which versions exist in `db-migration/common` **and in the open pull requests**, and take the next one: `V003.00__what_it_does.sql`. Start it with a comment that says why.
2. Never change a script that is on `main`. Every database that ran it would refuse to start; a repair is a further script.
3. The old version of the service still runs while the new script is applied. So renaming takes three releases: add the new column and write both, move the data, remove the old one.
4. The service is used while the script runs, so no script may hold a table for long. Squawk refuses in a new script what would ([which rules, and why](../../../../docs/quality/0003-no-script-blocks-the-running-service.md)):
   - An index on a table that exists: `CREATE INDEX CONCURRENTLY IF NOT EXISTS`, **alone in a script of its own**, because it cannot run in a transaction. On a table made in the same script a plain index is right.
   - `NOT NULL` on a column that exists: add `CHECK (x IS NOT NULL) NOT VALID`, and `VALIDATE` it in the next script. After that `SET NOT NULL` reads no row any more; it needs an exception with this reason. The same two steps for any other `CHECK` and for a foreign key.
   - Something it refuses is right here? Write the rule and the reason in the line above the statement: `-- squawk-ignore ban-drop-table -- empty, and no version reads it since V013.00`. Never for a whole script.
5. The classes for queries are generated from the scripts in the build, so the compiler shows every place that no longer fits. Queries belong into the `control` part, such as `OrderAccessBA`.
6. Test with the real database: write and read back, and for a rule of the table also the case it refuses.
7. New personal data: say in `docs/requirements.md` why it is kept and when it is deleted.

## Commands

```bash
ls db-migration/common                                        # the last version
gh pr list --json number,files --jq '.[]|select(.files[].path|startswith("db-migration/"))|.number' | sort -u
mvn -B -ntp verify -pl app -am                                # generates the classes and runs the tests
```

## Known mistakes

- The same version in two pull requests. Both are green alone, and `main` is red after the second.
- A version below the last one on `main`, after a merge of `main`: a database that already ran the higher script does not run the lower one. Nothing in the quick check says so. Give your own script, which is not on `main` yet, the next number.
- A word that PostgreSQL uses itself as a name: `user`, `order`, `key`.
- A script "failed with lock timeout": it waited 5 seconds for a table that somebody held, and gave up so that nobody waits behind it. A script in a transaction, which is the usual case, changed nothing, and the job tries again by itself, up to twice; for one with `CONCURRENTLY` see the next point. A statement of more than 5 minutes is stopped too, but the time of several statements adds up while the table stays locked. Both limits stand in `db-migration/callbacks/afterConnect.sql`; make the script smaller, not the limit larger.
- `CREATE INDEX CONCURRENTLY` that gave up leaves an index that is not valid and a failed entry in `flyway_schema_history`, so every further run is refused. The owner of the database first runs `DROP INDEX CONCURRENTLY` for it, then `flyway repair`, then the job again. It waits for every open transaction, so it goes out when few people use the service.
- The generator of the classes cannot read `NOT VALID`, `VALIDATE CONSTRAINT` and `CONCURRENTLY IF NOT EXISTS`, and the build stops. Hide as little as possible between `/* [jooq ignore start] */` and `/* [jooq ignore stop] */`, as `V016.00`, `V017.00` and `V018.00` do.
- A test that runs the scripts with `Flyway.configure()` never ends at `CREATE INDEX CONCURRENTLY`, because Flyway waits for its own lock. Use `ScriptSettings.flyway()`.
- Data written by one test and read by another. The order of the tests then decides.

## Check

`node tools/checks/quick.mjs`, then `node localdeployment/local.mjs up`: it applies all scripts to an empty database.
