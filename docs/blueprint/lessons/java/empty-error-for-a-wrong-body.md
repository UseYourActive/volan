---
date: 2026-12-30
---
# A body that did not fit got an empty answer

The framework answers with an empty 400 when JSON lacks a required field, past our error handling. All tests sent complete bodies.
**Rule:** test each write also with `{}`, with a wrong type and with broken JSON.
