---
status: accepted
date: 2026-12-30
---
# Events are saved with the data and sent afterwards

## Problem

When the queue is away for a moment, "order placed" would be lost and the parcel never leaves.

## What matters

1. No event is lost
2. The events of one order stay in order
3. Little to operate

## Decision

An event MUST be written into `t_outbox` in the transaction of its change. One sender at a time, over all copies of the service, sends in order and marks a row only after the topic accepted it. Receivers MUST accept an event twice.

[Decision 0007](../../../../docs/decisions/0007-readers-fetch-events-over-http.md) replaced one part: a row is marked by its number. A topic has to accept the event before only with the setting `EVENTS_WAY=aws`.

## Rejected

- **Send after saving.** Good, because it needs no table. Bad, because a crash in between loses the event.
- **Several senders that share the rows.** Good, because it is faster. Bad, because "shipped" can overtake "placed".

## Price

A delay of up to a second, a table to clean, and events that can arrive twice.

## Look again when

More than 200 events a second are needed.
