---
status: accepted
date: 2026-12-31
---
# One free server, and the laptop until then

## Problem

The project should cost nothing. Positions and alerts need a server that is always on and can be reached from outside; the connection at home cannot be reached.

## What matters

1. Free
2. Always on and reachable
3. The same images as everywhere

## Decision

Until step 3 everything MUST run on the laptop with `node tools/local/cluster.mjs`. From step 3 on it runs on one always-free ARM server of Oracle (2 cores, 12 GB, 200 GB) with a small Kubernetes and the same files of `gitops`. Terraform describes it in `iac`. A copy of the database leaves the server every night, encrypted. The parts for AWS that came with the blueprint stay unused.

## Rejected

- **A computer at home.** Good, because it is ours. Bad, because the provider shares its address among customers; it is the second choice, with an address of its own from the provider.
- **A rented server.** Good, because nobody takes it away. Bad, because it costs money every month; the last choice.

## Price

Free places can be sold out, and Oracle may take back a server that does almost nothing. Moving must therefore stay easy: the backup is tested by restoring it.

## Look again when

Oracle takes the server away, changes its limits again, or the memory is not enough.
