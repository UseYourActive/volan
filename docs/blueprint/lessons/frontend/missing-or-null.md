---
date: 2026-12-30
---
# A missing value came as null

The contract said the field is absent, the server wrote `null`, and the check knew only one of them.
**Rule:** treat absent and `null` alike, and test with a recorded answer of the real server.
