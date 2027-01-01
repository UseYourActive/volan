# garage

Part of volan. It keeps the cars of people with a picture of each, their fills, papers and expenses, tells what ends next over all cars, makes reminders of it and has phones woken for them through Google, adds up what a car costs, takes over many fills at once, proposes the days and the price of a new paper, says how parking is paid by message, keeps with whom a car is shared, and keeps which phones they use and whether these are woken.

## Run it on your computer

You need Java 25, Maven, Node 24 and Docker.

```shell
mvn package                                   # build and test
node localdeployment/local.mjs up             # the service with database, queues and stand-ins
node localdeployment/local.mjs token anna     # a token to call it with
java -jar ../../test-data-generator/target/volan-test-data-0.1.0.jar cars 200 > /tmp/cars.jsonl
node localdeployment/local.mjs fill /tmp/cars.jsonl    # many made-up cars; the member with the most is called anna
node localdeployment/local.mjs down           # stop it and remove its data
```

If a port is taken: set `APP_LOCAL_PORT` (8080) or `AWS_LOCAL_PORT` (4566).

The build uses two libraries of this repository. After a change of them, and once at the beginning: `mvn install -DskipTests` in the root folder.

## Test the running service

```shell
mvn install -DskipTests
mvn -P outside verify -pl '!app' -Dgroups='smoke|inside|contract|system'   # like a client, and like another service that hears the events
mvn -P outside verify -pl '!app' -Dgroups=outage                    # takes the queues, the sign-in and the service away
```

`api-garage-v1-test` holds the contract for cars, their pictures, fills, imports, papers, what ends next, reminders, expenses, costs, proposals for papers, parking, insurers, the choice of messages on phones, sharing a car, makes and models and the smoke test, `system-integration-test` the whole scenarios and the outages.

The speed target: put a token into the variable `TEST_TOKEN`, then `mvn -f load-test/pom.xml gatling:test`. It adds cars and looks at them.

## More

- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)
- [The rules behind the days and prices of papers](docs/paper-rules.md)
- Why it is built this way: [events](docs/decisions/0001-events-are-saved-with-the-data.md), [tables](docs/decisions/0002-tables-change-in-a-job-before-the-deploy.md), [makes and models](docs/decisions/0003-makes-and-models-come-from-wikidata.md), [files](docs/decisions/0004-files-are-in-the-database.md), and [what holds for the whole project](../../docs/decisions/README.md)
