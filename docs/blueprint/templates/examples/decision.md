---
status: accepted
date: 2026-12-30
---
# Messages are saved with the data and sent afterwards

## Problem

When the queue is away for a moment, "order paid" is lost, and the warehouse never ships. It happened 14 times last month.

## What matters

1. No message is lost
2. The order of messages for one order stays right
3. Little to operate

## Decision

A message MUST be written into `t_outbox` in the same transaction as the data. One sender at a time reads the table in order, sends, and marks a row only after the queue accepted it. Receivers MUST accept a message twice.

## Rejected

- **Send after saving.** Good, because it needs no table. Bad, because a crash in between loses the message.
- **Several senders that share the rows.** Good, because it is faster. Bad, because "paid" can overtake "ordered".

## Price

One more table that has to be cleaned, a delay of up to a second, and messages that can arrive twice.

## Rollout

1. The table and the sender, switched off
2. Receivers that accept repeats
3. The switch per message type; back with the same switch

## Look again when

More than 200 messages a second are needed.
