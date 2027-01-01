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
| Measure | No text below the contrast 4.5:1 (large text 3:1), no text of more than 20 characters below 12 px, no shorter text below 11 px, no framed card in a framed card, no text with two or more lines of more than about 80 characters, except where an exception allows it |

## Why this number

The limits are those of the detector; where it makes a difference between kinds of text, we take the stricter one for all. The contrast is WCAG 2 AA and D2.3 of the [design guide](../../web/docs/design.md). The other three are D3.1, D3.3 and its last paragraph. They need no opinion, so a check can decide them. Everything else that the detector finds is a hint for the designer or is off; the verdict and the reason of each of its 63 rules are in `web/tools/design/rules.mjs`, and a test compares that list with the installed detector.

## How it is measured

`npm run pictures` in `web/`, and the job `build-web / outside` in every pull request that changes the web client:

1. `web/e2e/pictures.spec.ts` takes a picture of a page, and `web/e2e/design.ts` lets the detector read the same open page through the local port of the browser, in light and in dark. No page is opened twice.
2. `web/e2e/overlooked.ts` measures the contrast and the size of text, the length of lines and framed cards once more on the same page, and adds what the detector did not name. The detector guesses the purpose of a text from names and roles: part of a class name like `postcode`, `paper-preview` or `legal` is enough to pass over small text, and one like `visually-hidden-x` to pass over pale text in a `span`. Inside a dialog it looks for no cards, a link or a button is never a card for it, and it does not read the value of a form field. Our own measurement knows no names, and it reads the value, the example (`placeholder`) and the choice of a form field. As a card it leaves out only form fields, cells of a table, the dialog itself, and plain links and buttons. A framed link or button that holds a heading, a paragraph, a list, a table or texts below each other is a card.
3. `web/e2e/design.spec.ts` plants each fault on our own welcome page. When the detector misses one, the test fails, and with it the job. It also plants the faults that the detector passes over, and expects the report to refuse them.
4. `web/tools/design/report.mjs` judges the results. It also refuses an address of `app.routes.ts` or of a `<feature>.routes.ts` that was not measured at both widths, in light and in dark, and an exception that nothing needs any more. Its report is in the summary of the job and next to the pictures, as `design.md`.

**An exception** stands in `EXCEPTIONS` of `rules.mjs` and names the rule, the page, the place, the rule of the design guide that allows it, and the reason. A mark in the page is no way around it: the detector itself skips an element with the attribute `data-impeccable-ignore` or with the names of its own overlays (`impeccable-…` as class or id), also with `--no-config`. So `web/e2e/design.ts` looks for these on every page, and the report refuses them.

**The tool:** `impeccable` is pinned to one version, because another one can judge differently. It is a program for tests, licence Apache 2.0, and is in no image. It uses no model and no key. Its telemetry, search for updates and sign-in are switched off in `web/e2e/design.ts`.

**What it does not see:** a state without a picture.

- *Contrast:* controls that are switched off (`disabled`, `aria-disabled`) and their labels, which WCAG exempts. Text on a gradient or a picture, text filled with its background and text in an SVG are left to the detector, with its guesses; so nobody measures the value of a form field on a gradient or a picture. Our own measurement takes the colours of the elements around a text, so it does not know one that comes from a neighbour lying below it, from `::before`, from a filter or from a blend mode. In a date field it takes the colour of the field, not one set for its single parts.
- *Cards:* a card in a card that differs only in its background; a card with a frame that is smaller than 80 × 40 px; inside a dialog or as a link or button, a card without a frame on all four sides or a shadow; a framed link or button with a single text that is no heading or paragraph, which counts as a control.
- *Size:* text that CSS writes (`::before`), that is part of a picture or a shadow root, or that `transform` or `zoom` makes smaller.
- *Long lines:* text typed into a `textarea`.
- *Whether a page is good:* the designer role still looks.

**Where it is stricter than the guide:** it counts the characters of a line, D3.3 sets a width. With a narrower font than that of the build machine it can refuse a text that follows D3.3.

## Result

| Date | Value | Conditions |
| --- | --- | --- |
| 2026-12-31 | 0 faults, no exception | 186 views, with the pages for fuel; about one second for each view |

## When it is missed

Repair the page; the report names the place. When the design guide allows it there, add an exception. The verdict of a rule changes only with a reason in `rules.mjs`.
