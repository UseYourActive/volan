---
status: accepted
date: 2026-12-30
---
# The gateway holds the public key of the sign-in

## Problem

Calls without a valid token should not reach the services. The free Kong checks a token with a key from its settings; fetching the keys from the sign-in is part of the paid version.

## What matters

1. No security code of our own
2. No costs
3. A change of the key is possible without a long outage

## Decision

The public key of each environment MUST stand in `keys/`, read from the sign-in by `tools/gateway/build.mjs key`. The services fetch the keys themselves and MUST check every token again.

## Rejected

- **A small program of our own inside Kong.** Good, because it would follow a new key by itself. Bad, because a mistake in it opens every door.
- **No check at the gateway.** Good, because there is nothing to maintain. Bad, because every stranger could keep the services busy.

## Price

A new key of the sign-in is a pull request first. When it changes without one, everybody gets 401; the repair is that command, a merge and a deploy.

## Look again when

Keys change more often than twice a year, or the free Kong learns to fetch them.
