---
date: 2026-12-31
---
# The quick check did not know what the build of the devtools refuses

Only the build of the devtools started actionlint, so a variable without quotes in a workflow was found on GitHub, after the work was handed in. Until then only a lesson asked people to run it by hand.
**Rule:** after a change in `.github/workflows/`, run `node tools/checks/quick.mjs`; where the tools of the agents are, its part `actionlint` starts the same script as the build of the devtools. `UNABLE actionlint` means that nobody looked at the workflow yet. An option that may be empty is written `${OPTION:+"$OPTION"}`.
