# 2026-12-30 Orders stayed on "waiting for payment"

**In two sentences:** For 40 minutes no order was confirmed, 212 customers waited. No money was lost.

## What happened

| Time (UTC) | Event | Source |
| --- | --- | --- |
| 09:12 | The payment partner answers after 30 s instead of 0.3 s | dashboard "partners" |
| 09:14 | All connections to the database are in use | metric `db.pool.active` |
| 09:31 | Customers call | support |
| 09:52 | The partner is fast again, the queue empties | dashboard "partners" |

## Expected and real

One slow partner should delay payments. In reality nothing worked, not even reading an order.

- **Trigger:** the slow partner
- **Cause:** the call to the partner happened inside a database transaction and held its connection
- **How we found it:** by phone; an alarm on waiting orders would have shown it 17 minutes sooner

## What we do

| Action | Ticket | Stops the trigger, the cause or the blindness |
| --- | --- | --- |
| Call the partner between two transactions | #51 | cause |
| Limit of 2 s and a circuit breaker | #52 | trigger |
| Alarm: orders waiting longer than 5 minutes | #53 | blindness |

**Lesson:** never call an outside system while holding a database connection.
