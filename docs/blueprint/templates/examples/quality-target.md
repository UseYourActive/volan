---
status: accepted
date: 2026-12-30
characteristic: performance
---
# An order is answered within 200 ms for 95 of 100 requests

## Scenario

| Part | |
| --- | --- |
| Who or what starts it | Customers |
| What happens | 50 orders a second for ten minutes |
| Which part is meant | orders service with its database |
| Under which conditions | Two copies, one million stored orders |
| What the system does | Accepts every order |
| Measure | 95 % within 200 ms, no error |

## Why this number

Above about 300 ms people press the button twice.

## How it is measured

`OrderLoadTest`, every week in the pipeline; the median of three runs counts.

## Result

| Date | Value | Conditions |
| --- | --- | --- |
| 2026-12-30 | 140 ms | as above |

## When it is missed

Compare the times of the database calls in the trace with those of the last good run.
