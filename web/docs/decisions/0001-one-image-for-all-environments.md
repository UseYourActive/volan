---
status: accepted
date: 2026-12-30
---
# One image for all environments, settings are read at the start

## Problem

The usual way puts the address of the sign-in into the files while building. Production then gets files that nobody tested.

## What matters

1. What was tested is what runs
2. A wrong setting is noticed at once
3. A changed setting needs no build

## Decision

The browser MUST read `config.json` before the application starts, and the web server MUST read `environment.conf`. Both come from the overlay of the environment. The client MUST be served under `/app`, at the same address as the services, so no browser has to ask whether a call to another address is allowed.

## Rejected

- **One build per environment.** Good, because nothing is loaded at the start. Bad, because the tested files are not the ones that run.
- **An address of its own for the client.** Good, because it can come from a network of caches. Bad, because every service then needs rules for foreign addresses.

## Price

One small request more at the first visit.

## Look again when

The client is used far away from the servers and the files should come from nearer.
