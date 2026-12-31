---
date: 2026-12-31
---
# A check of ten minutes failed by chance, because a new second had begun

A test of the sign-in demanded `expires_in === 600`. The server calculates that field when it answers, so a few of a thousand correct answers said 599; `exp - iat` can be 601 in the same way. The test also searched a token for a short name and looked into its random numbers.
**Rule:** a check of a duration allows the one second between two looks at the clock, and says why. The exact value is tested in the file that sets it. A search for a name leaves out random values.
