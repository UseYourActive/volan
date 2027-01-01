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

`CarLoadTest` in `load-test`, one minute after a warm-up of ten seconds; the median of three runs counts.

## Result

| Date | Value | Conditions |
| --- | --- | --- |
| 2026-12-31 | 4 ms, no error | Cars. Three runs: 6, 4 and 4 ms, each 3,260 requests. Everything of `local.mjs` and the load test on one machine with 4 processors, at most about 5,000 stored cars, all of one member |
| 2027-01-01 | 4 ms, no error; with a pool of 16 also 4 ms, no error | Cars of `CarLoadTest`. One copy, pool of 8 connections. Three runs: 6, 4 and 3 ms; with 16 before, on the same machine: 7, 4 and 4 ms. Each run 3,260 requests, each size of the pool began with an empty database. Everything of `local.mjs` and the load test on one machine of GitHub with 4 processors (AMD EPYC 9V74) and 16 GB of memory |

## When it is missed

Compare the times of the database in a trace with those of the last good run.
