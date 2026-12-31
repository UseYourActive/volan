# Quarkus

Written for Quarkus 3.40. The general rules are in [java](../rules/java.md) and [api](../rules/api.md).

## Beans

- `@ApplicationScoped` is the normal choice. Everything else needs a reason.
- **"Unproxyable bean class"** at the start: a scoped bean needs a constructor without parameters, mostly in resources with a common base class. Only these classes may use field injection. Say why in the code, and name each of them in the architecture test. Never open a whole package.
- One behaviour per kind of thing (channel, partner, format): one interface, one bean each, found through CDI. Settings per kind are a `Map<Kind, Limits>` in one `@ConfigMapping`, so a new kind needs no change in old code.

## Settings

- Own settings come from a `@ConfigMapping` interface. Framework settings (`quarkus.*`) do not fit into one; a constructor parameter with `@ConfigProperty` is right for those.
- **Settings that change the build** (`quarkus.container-image.build`, `quarkus.package.*`) never stand in `application.properties` without a profile. They work in every Maven run, also in the job that only tests. Give them to the one command that needs them: `-Dquarkus.container-image.build=true`.
- How often a job runs is a setting: `@Scheduled(every = "{orders.cleanup.every}")`.
- An `.env` file can win over the settings of the test profile. Tests that must not reach a real partner set the address themselves and check that it is the stand-in.

## Requests

- Plain code on virtual threads (`@RunOnVirtualThread`) for work that waits. `Uni` and `Multi` only where data really flows as a stream.
- Two libraries for JSON in one build fight about who reads and who writes. Keep one.
- An object for query parameters (`@BeanParam`) may be a class with setters when the version cannot take a record. It holds no logic and stays in `api`.

## Tests

- `@QuarkusTest` for endpoints, queries and what the framework connects; plain JUnit for everything else.
- The normal JaCoCo plugin shows 0 % for classes that run in `@QuarkusTest`. The extension `quarkus-jacoco` counts them; both write into one file.
- Every test profile starts the application again. A few profiles, used by many tests.
