# Larger test suites

The levels and rules are in [tests](../rules/tests.md). This is about suites that test a running system.

## Clients for tests

- A test never speaks HTTP. One class per resource knows path, sign-in and JSON, and has methods with names of the business: `place`, `cancel`.
- Read the contract before writing the class; never guess a path. In our services the client is made from it.
- The answer is one of three, so nobody forgets a case: worked, refused with a known error, not readable. Errors have types too, and testing them is as easy as testing success.
- Query parameters go through the encoder of the client, never by joining text.

## Side by side

- No `static` that changes and no `getInstance()`: tests run at the same time and get the state of another one.
- Made-up data has a seed that is printed, so that a run can be repeated.
- A list may already hold data of others. Check its form and your own entry, not the number of entries.

## Tests against a running system

- They are off unless somebody switches them on, by a tag and a flag. Both come in the same change as the first such test, or the next build of somebody else is red.
- Never write a test that is green only while a known fault exists. Report the fault.
- Looking directly into a database: first make sure that it is the right one, for example by its list of migrations. Another program may answer on the same port. A failed look fails the test; it never becomes a warning.

## In a browser

- Page classes know the elements; tests know only `signIn`, `order`, `message`. Checks stand in the test.
- Find elements like a person: role, label, text. Then a test id. A path of CSS classes needs a reason.
- Never read a state once (`count()`, `isVisible()`): use the checks that wait, such as `toHaveCount`.
- One browser context per test. **Playwright for Java may not be shared between threads:** one instance per thread.
- Keep the trace of every failed test; it shows more than a picture.

## Under load

| Part | Holds |
| --- | --- |
| Protocol | Address and headers |
| Step | One call with its check |
| Scenario | The way of one user, made of steps |
| Simulation | Scenario, number of users, limits |

- **The address has no default, and the test stops without one.** It must never reach production by accident, also not when somebody asks for it in passing.
- For services on the internet say how many users **arrive** per second. A fixed number of users waits politely when the service gets slow, and hides the problem.
- Every simulation has limits: share of good answers, and the time of 95 of 100. The average hides the slow ones.
- Data moves between steps in the session, never in fields of a class.
- Write down version, target and time with the result, or it cannot be compared.

## The answer must not change

For a new JSON library, a new version of it or of the framework: tests of the form are not enough, because they do not see an empty field that appears or a date in another format. Save real answers before, compare them after. Another order of fields is fine. Numbers and times that are new in each run are replaced before comparing. Everything else is a fault.
