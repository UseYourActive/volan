---
date: 2026-12-30
---
# Errors of the gateway looked different from ours

The contract promised one form for every error, and the services kept it. The gateway answered 401, 413 and 429 itself, in a form no client expected.
**Rule:** test the contract through the gateway, not only at the service.
