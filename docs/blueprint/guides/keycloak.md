# Sign-in with Keycloak

The rules are in [security](../rules/security.md). The local cluster uses a stand-in, so nothing here is needed to start.

## How it is divided

| Thing | Use it for | Not for |
| --- | --- | --- |
| Realm | A group of people with its own sign-in; one per environment, and per customer when their people must never mix | One per application |
| Client | One application. A web page or app is `public` and uses PKCE; a service is `confidential` | One per environment |
| Role of the realm | What somebody is in the business: `customer`, `support` | Single buttons |
| Role of a client | A right inside one application | |
| Group | Who belongs together; gives roles to many people | A check in the code |
| Client scope | Which data goes into the token | Rights of a person |

## Tokens

- A service checks signature, issuer, end **and audience**. Keycloak adds no fitting audience by itself: every API needs a mapper for it. Without one, a token for another application works here too.
- Short life: 5 to 15 minutes. The client renews it.
- Few data in it, standard names first (`sub`, `email`). Never ask Keycloak on every request.
- Services talk to each other with the client credentials of a service account, never with the password of a "technical user".

```properties
# Quarkus
quarkus.oidc.auth-server-url=${OIDC_URL}
quarkus.oidc.token.audience=${OIDC_AUDIENCE}
# Spring Boot
spring.security.oauth2.resourceserver.jwt.issuer-uri=${OIDC_URL}
spring.security.oauth2.resourceserver.jwt.audiences=${OIDC_AUDIENCE}
```

Quarkus finds the roles in `realm_access.roles` by itself. **Spring does not**: it needs a `JwtAuthenticationConverter`, or every check for a role says no.

## Settings are files

The realm is a file in Git, imported in development (`start-dev --import-realm`) and brought to other environments by Terraform or a script that only adds what is missing. Nobody clicks in production. Secrets of clients are never in that file; look for them before the commit, because an export can contain them.

## Tests

Tokens signed with a key of the test have the same form as the real ones. Never switch security off in tests. Try: no token (401), an old one (401), one for another audience (401), the wrong role (403).
