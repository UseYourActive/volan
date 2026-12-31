# Playbook: a database change

Open this when a ticket adds or changes a table, a column or stored data. Follow the steps exactly; the rules are in [database](../../../../docs/blueprint/rules/database.md).

## Steps

1. Look which versions exist in `db-migration/common` **and in the open pull requests**, and take the next one: `V003.00__what_it_does.sql`. Start it with a comment that says why.
2. Never change a script that is on `main`. Every database that ran it would refuse to start; a repair is a further script.
3. The old version of the service still runs while the new script is applied. So renaming takes three releases: add the new column and write both, move the data, remove the old one.
4. A change of a large table must not lock it: a new column without a computed value, an index `CONCURRENTLY` in a script of its own.
5. The classes for queries are generated from the scripts in the build, so the compiler shows every place that no longer fits. Queries belong into the `control` part, such as `OrderRepository`.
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
- A word that PostgreSQL uses itself as a name: `user`, `order`, `key`.
- Data written by one test and read by another. The order of the tests then decides.

## Check

`node tools/checks/quick.mjs`, then `node localdeployment/local.mjs up`: it applies all scripts to an empty database.
