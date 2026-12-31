# Requirements

One sentence, one number, one thing. MUST has no exception; SHOULD needs a written reason to break it. A number is never used again, also after its rule is gone. The number may stand in code and tests, so that one search shows what a rule touches.

| Id | Rule | Test |
| --- | --- | --- |
| SIG-001 | Whoever is not invited MUST NOT get an account or a token | `sign-in`, `invite` |

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
