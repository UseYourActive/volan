---
status: accepted
date: 2026-12-30
characteristic: performance
---
# The client is quick, also with many orders

## Scenario

| Part | |
| --- | --- |
| Who or what starts it | A customer with a phone |
| What happens | Opens the client for the first time; a regular customer looks at 1,000 orders |
| Which part is meant | The client, without the time of the services |
| Under which conditions | The real image |
| What the system does | Shows the page and answers clicks |
| Measure | Not more than 600 kB of scripts and styles before compressing at the first visit; a click with 1,000 orders on the page within one second |

## Why this number

600 kB are about 150 kB compressed, which take a second on a slow mobile connection. The second for 1,000 orders holds on the shared machines of GitHub, which are several times slower than a phone; on a laptop it is under 0.1 seconds.

## How it is measured

The build fails above the size (`budgets` in `angular.json`). `e2e/speed.spec.ts` changes the language with 1,000 orders on the page, because that draws everything again.

## Result

| Date | Value | Conditions |
| --- | --- | --- |

## When it is missed

`npx ng build --stats-json` shows which library is large. For a slow page record a profile in the browser and look for work that repeats per row.
