---
date: 2026-12-31
---
# The sign-in took half a minute longer because it could not write

With a read-only file system Keycloak started in 34 instead of 4 seconds. Three warnings about "cannot create new instance", 10 seconds apart, named neither the folder nor the reason: it could not make `data/transaction-logs`.
**Rule:** a program with a read-only file system that starts slowly or warns gets the missing folder, not more patience. Compare the start with and without `--read-only`.
