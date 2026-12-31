# One more business service

A service is worth its own database, contract and deploy. A new table or page is not one: look first whether an existing service should do it.

1. In the folder of the blueprint, on the version in `.blueprint.json`: `node tools/apply.mjs --to ../volan --add payments`. It brings `services/payments`, its pipeline and its place in `pom.xml`, `agents/repositories.json`, Dependabot and the checks. What it cannot join it shows; bring that in by hand.
2. `mvn com.spotify.fmt:fmt-maven-plugin:format -P outside` in `services/payments`, because the name changed the length of lines.
3. The code starts as a copy of the example `order`. Replace feature, contract, tables and tests with your own. Two services must not offer the same path.
4. Its password for the database: an entry `volan-local/payments-db` in `gitops/secrets/local.json`, like the one of the first service. For test and prod with `gitops/tools/gitops/secret.mjs`.
5. Its queues, if it sends or receives events: the messaging module in `iac/environments/`.
6. Its paths from outside: the playbook of `api-gateway`. Its flags: a file in `feature-flags/flags/`; without one everything there counts as off.
7. The service in `docs/architecture/model.c4`, with the name from `agents/repositories.json`.

**Check:** `mvn install`, `node tools/checks/run.mjs`, `node tools/site/compare.mjs`, then `node tools/local/cluster.mjs up` and `test`

Known mistake: the program starts and stops again at once in the cluster. Its password from step 4 or a queue from step 5 is missing; `node tools/local/cluster.mjs status` says which.
