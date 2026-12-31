---
date: 2026-12-31
---
# Sessions of a provider that was removed came back to life

Keycloak refused a refresh token after its provider was deleted, so replacing a provider seemed to end the old sessions. It only looks whether a provider with that alias exists: as soon as the new one had the same alias, the old token worked again. The first try had asked between the two steps.
**Rule:** whoever replaces what sessions rest on ends the sessions as a step of its own, and the test asks with an old token after the last step, not in the middle.
