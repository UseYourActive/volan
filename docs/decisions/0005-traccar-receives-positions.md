---
status: accepted
date: 2026-12-31
---
# Traccar receives positions, the service trips understands them

## Problem

Positions come from a phone first and from a tracker in the diagnostic socket later. Each kind of tracker speaks its own language.

## What matters

1. The step from phone to tracker changes no code of ours
2. Alerts within two minutes
3. Our data in our own model

## Decision

Traccar MUST receive the positions of all devices and pass them on to the service `trips` over HTTP. `trips` makes trips, parking spots, zones and alerts of them and owns that data. Clients never talk to Traccar. A position that arrives twice or late MUST NOT make a second trip.

## Rejected

- **Our own receiver.** Good, because one part less runs. Bad, because the language of each tracker would be our work.
- **Traccar with its own app.** Good, because it exists. Bad, because cars, costs and navigation would live in another app.

## Price

One more ready-made part with its own database, which has to be updated.

## Look again when

Only one kind of tracker is ever used and Traccar costs too much memory.
