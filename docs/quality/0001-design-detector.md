---
status: accepted
date: 2026-12-31
characteristic: usability
---
# No page of the web client has one of four measurable faults of design

## Scenario

| Part | |
| --- | --- |
| Who or what starts it | A pull request that changes the web client |
| What happens | The browser tests open every page and take its picture; the detector of [Impeccable](https://github.com/pbakaus/impeccable) measures the open page |
| Which part is meant | Every address of the web client, in the states of `web/e2e/pictures.spec.ts` |
| Under which conditions | The real image with played cars, 1440 px and 390 px wide, light and dark |
| What the system does | Refuses the pull request and names the rule, the place and the pages |
| Measure | No text below the contrast 4.5:1 (large text 3:1), no running text below 12 px, no link, button, label, table cell or other short text below 11 px, no card in a card, no text with lines of more than about 80 characters, except where an exception allows it |

## Why this number

The limits are those of the detector. The contrast is WCAG 2 AA and D2.3 of the [design guide](../../web/docs/design.md). The other three are D3.1, D3.3 and its last paragraph. They need no opinion, so a check can decide them. Everything else that the detector finds is a hint for the designer or is off; the verdict and the reason of each of its 63 rules are in `web/tools/design/rules.mjs`, and a test compares that list with the installed detector.

## How it is measured

`npm run pictures` in `web/`, and the job `build-web / outside` in every pull request that changes the web client:

1. `web/e2e/pictures.spec.ts` takes a picture of a page, and `web/e2e/design.ts` lets the detector read the same open page through the local port of the browser, in light and in dark. No page is opened twice.
2. `web/e2e/design.spec.ts` plants each fault on our own welcome page. When the detector misses one, the test fails, and with it the job.
3. `web/tools/design/report.mjs` judges the results. It also refuses an address of `app.routes.ts` that was not measured at both widths, in light and in dark, and an exception that nothing needs any more. Its report is in the summary of the job and next to the pictures, as `design.md`.

**An exception** stands in `EXCEPTIONS` of `rules.mjs` and names the rule, the page, the place, the rule of the design guide that allows it, and the reason. There is no other way: the detector itself skips an element with the attribute `data-impeccable-ignore` or with the names of its own overlays (`impeccable-…` as class or id), also with `--no-config`. So `web/e2e/design.ts` looks for these on every page, and the report refuses them.

**The tool:** `impeccable` is pinned to one version, because another one can judge differently. It is a program for tests, licence Apache 2.0, and is in no image. It uses no model and no key. Its telemetry, search for updates and sign-in are switched off in `web/e2e/design.ts`.

**What it does not see:** a state without a picture, too small text inside `aria-hidden`, a card in a card that differs only in its background, and whether a page is good. The designer role still looks.

**Where it is stricter than the guide:** it counts the characters of a line, D3.3 sets a width. With a narrower font than that of the build machine it can refuse a text that follows D3.3.

## Result

| Date | Value | Conditions |
| --- | --- | --- |
| 2026-12-31 | 0 faults, no exception | 150 views; about one second for each view |

## When it is missed

Repair the page; the report names the place. When the design guide allows it there, add an exception. The verdict of a rule changes only with a reason in `rules.mjs`.
