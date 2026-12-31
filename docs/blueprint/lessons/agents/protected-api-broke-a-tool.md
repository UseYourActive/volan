---
date: 2026-12-30
---
# Protecting the API broke a tool without a red check

The API began to ask for a token, the agents' tool sent none, and its tests stayed green because the fake server ignored headers.
**Rule:** when access changes, change every caller in the same ticket. A fake checks what the real server checks.
