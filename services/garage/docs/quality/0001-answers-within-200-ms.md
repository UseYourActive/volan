---
status: accepted
date: 2026-12-30
characteristic: performance
---
# 95 of 100 requests are answered within 200 ms

## Scenario

| Part | |
| --- | --- |
| Who or what starts it | Members |
| What happens | 25 members a second add a car and look at it |
| Which part is meant | The service with its database |
| Under which conditions | One copy |
| What the system does | Adds every car |
| Measure | 95 % within 200 ms, no error |

## Why this number

Above about 300 ms people press the button twice.

## How it is measured

`CarLoadTest` in `load-test`, one minute after a warm-up of ten seconds; the median of three runs counts. Until the example is gone, `OrderLoadTest` measures the same target with orders.

## Result

| Date | Value | Conditions |
| --- | --- | --- |

## When it is missed

Compare the times of the database in a trace with those of the last good run.
