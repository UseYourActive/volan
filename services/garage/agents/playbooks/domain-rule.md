# Playbook: a rule of the business

Open this when a ticket adds or changes a rule, a calculation or a state: a price, a limit, who may do what and when.

## Steps

1. Find the rule in `docs/requirements.md` and note its number. A rule that is not there yet is added in the same pull request.
2. Find its place. A rule about one order is a method of `OrderBE`; a calculation without outside systems is a class like `OrderPricingBA`; a rule that needs the database is a `BA` in `control` too. What the endings mean: [structure](../../../../docs/blueprint/rules/structure.md).
3. A new state is a value of `OrderStatus` with the changes it allows. Look at every `switch` and every query that names states.
4. A number that somebody may want to change belongs into the settings (`OrdersConfig`), for every environment.
5. Tests without a server: the rule is broken, the rule is kept, and exactly at the edge. For a calculation also one with random values that must always hold.
6. Look what already stored data does with the new rule. Old orders were made under the old one.
7. The behaviour changed: follow the playbook for the documents.

## Known mistakes

- The same rule in the frontend and the service. The service decides; the client asks it.
- Checking and then writing in two steps. Between them another request does the same; let the database decide.
- Time from the clock inside the rule. Hand it in, so a test can choose it.
- A test that repeats the formula of the code. Write the expected number by hand.

## Check

`node tools/checks/quick.mjs`. In the summary: the number of the rule and the test for each side of its edge.
