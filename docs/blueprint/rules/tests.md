# Tests

Choose the cheapest level that proves the behaviour.

| Level | For | Where it runs |
| --- | --- | --- |
| Unit, no framework | Every class with a rule | every build |
| Property: a rule that holds for every input, tried with many made-up ones | Calculations, limits | every build |
| Component, with the framework and a real PostgreSQL | Endpoints, queries, fault answers | every build |
| Contract module, against the running service | The contract as a client sees it | pipeline and test environment |
| System integration | Whole scenarios with queues and database | pipeline and test environment |
| Smoke | A handful, read only | every environment, production too |
| Load | Time and errors under many requests | weekly, and before a big release |

| Rule | Why | Checked by |
| --- | --- | --- |
| The name says the behaviour: `aTooLargeOrderIsRefused` | A red test explains itself | review |
| One behaviour per test: prepare, act, check | One reason to fail | review |
| Test at the limit and one step beyond | Faults live there | mutation tests |
| A repaired bug starts with a test that fails | It cannot come back unseen | review |
| Never wait a fixed time; wait for the state with a limit | Too short or too long | architecture test |
| Time and chance are handed in | A test gives the same result every day | architecture test |
| Test data comes from builders with sensible defaults | A test shows only what matters | review |
| What crosses services comes from the test data generator, new in every run, with the seed printed | It finds what nobody thought of, and can be repeated | contract tests |
| Tests never see real passwords or real partners | They could change something real | test settings |
| Silent features (audit, alarms, scheduled jobs) have a test that they are heard | Nothing else turns red | review |
| Lines and branches that tests run may only rise | New code without a test is seen | JaCoCo, gate guard |
| Property tests use JUnit with fixed seeds, and a failed one names its seed | It can be repeated, and needs no further library | review |
| Every check has an example that breaks it on purpose | A check nobody saw fail may check nothing | tests of the checks |
| A test that fails now and then is a fault with high priority | People stop believing red | unreliable tests become tickets |
