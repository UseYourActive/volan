---
date: 2026-12-30
---
# The audit was silent, and everything was green

The class had no `@Path` of its own, so the framework registered the generated interface and the audit annotation on the class did not exist for it.
**Rule:** a resource repeats `@Path`, and a test asks for the audit line itself. Everything that works silently needs a test that it is heard.
