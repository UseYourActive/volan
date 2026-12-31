# Playbook: test data

Open this when a ticket needs new data for tests: a new thing, a new field, or a new kind of mistake.

## Steps

1. Is it useful for more than one service? If not, it belongs into the `test-base` of that service.
2. Make a record for the thing, and a method in `TestData` that builds it from the random numbers there. Never use the clock, `Math.random()` or `UUID.randomUUID()`: the data would not repeat.
3. Give it the shape of real life: few with many, many with few, and the values that have hurt before.
4. New random numbers go to the end of a method. In the middle they change everything that comes after them, for everybody.
5. A thing with a rule gets one broken example per rule, each with exactly one mistake.
6. Something the catalog or another service must know too, such as a product? Change the stand-ins of the services in the same ticket; a contract test there compares them.
7. Leave the version as it is: nothing is released, and the `pom.xml` files of the services name this one.

## Known mistakes

- Two mistakes in one broken example. The service finds the first, and nobody notices that the second is accepted.
- Real names, addresses or numbers of people. Invent them; mail goes to `example.com`.
- Only tidy data. The page works until the first customer called O'Neill.

## Check

`mvn verify`, then `node tools/checks/run.mjs`.
