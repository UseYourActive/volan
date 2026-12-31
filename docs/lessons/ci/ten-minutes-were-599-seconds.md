---
date: 2026-12-31
---
# A check of ten minutes failed by chance, because a new second had begun

`try.mjs` of the sign-in demanded `expires_in === 600`. Keycloak calculates that field when it answers, so 4 of 1149 correct sign-ins said 599. `exp - iat` comes from two looks at the clock as well and can be 601. The same script searched a token for the name "anna" and also looked into its random numbers.
**Rule:** a check of a duration allows the one second between two looks at the clock, and says why. The exact value is tested in the file that sets it. A search for a name leaves out random values.
