# Spring Boot

For projects that use Spring Boot instead of Quarkus. All rules of [java](../rules/java.md), [api](../rules/api.md), [database](../rules/database.md) and [tests](../rules/tests.md) hold; this says how they look here. The blueprint has no ready service for Spring Boot: structure, checks, agents and pipelines can be used, the code of the service is yours.

| Topic | How |
| --- | --- |
| Injection | One constructor, `final` fields, no annotation needed. Never `@Autowired` on a field |
| Settings | A record with `@ConfigurationProperties`, switched on by `@ConfigurationPropertiesScan`, checked with `@Validated`. `@Value` only for settings of the framework |
| Layers | The packages of [structure](../rules/structure.md). Spring Modulith can check the borders between features |
| Endpoints | A thin `@RestController` that implements the interface made from the contract |
| Errors | One `@RestControllerAdvice` that answers with `ProblemDetail` and the stable `code` |
| Transactions | `@Transactional` on the boundary of a feature, never on a controller. Calls inside the same class do not start one |
| Queries | jOOQ works as in Quarkus. With Spring Data a repository stays inside its feature |
| Kinds of behaviour | Inject `Map<String, Channel>`: Spring fills it with all beans by name |
| Virtual threads | `spring.threads.virtual.enabled=true` |
| Tests | Plain JUnit for rules, `@WebMvcTest` for endpoints, `@DataJpaTest` or `@JooqTest` with a real PostgreSQL for queries, a few `@SpringBootTest` for the whole |

## Known traps

- Spring does not read the roles of Keycloak by itself; see [Keycloak](keycloak.md).
- Every different set of `@MockitoBean` starts a new application in the tests. Many different sets make the tests slow.
- A lazy relation read outside its transaction fails, or quietly makes a query for each row. Load what the answer needs, and count the queries in a test.
- A new main version often changes the JSON library or its defaults. Compare real answers before and after, see [test suites](test-suites.md#the-answer-must-not-change).
