---
status: accepted
date: 2026-12-31
characteristic: performance
---
# The pages of the web client stay as quick and light as they are

## Scenario

| Part | |
| --- | --- |
| Who or what starts it | A pull request that changes the web client |
| What happens | [Lighthouse](https://github.com/GoogleChrome/lighthouse) loads each page three times; the middle value counts |
| Which part is meant | The page for signing in, what ends next, the cars, and the page of one car with papers, fills and expenses |
| Under which conditions | The real image with a played sign-in and played cars, as a phone: a small screen, slow 4G, a quarter of the processor, an empty cache. A signed-in page is measured as after a reload, with the way over the sign-in |
| What the system does | Refuses the pull request and names the page and the number |
| Measure | The limits below |

| Page | All scripts | Largest content | Blocking time | Shift of the layout |
| --- | --- | --- | --- | --- |
| Signing in | 195 kB | 3.8 s | 200 ms | 0.1 |
| What ends next | 195 kB | 6.0 s | 200 ms | 0.1 |
| The cars | 195 kB | 6.0 s | 200 ms | 0.1 |
| One car | 235 kB | 7.4 s | 200 ms | 0.1 |

They stand in `web/tools/speed/limits.mjs`, and only there a check reads them. All scripts means what is sent, compressed, at the first visit.

## Why this number

- **Scripts and largest content:** what `main` reached on 2026-12-31, with about a tenth of room for the scripts and a fifth for the time. They keep a page from getting worse; they do not say that it is quick enough.
- **Blocking time and shift:** the values up to which Lighthouse and the Web Vitals call a page good. `main` is far below both.
- All four are hard limits, because ten measurements of `main` in a row stayed below them. One that does not would go into `onlyWarns` of its page and only warn.

The build has a limit of its own for the first scripts and styles, before compressing: [quick with many cars](../../web/docs/quality/0001-quick-with-many-cars.md). It does not see what a page loads later.

## How it is measured

`npm run speed` in `web/`, and the job `build-web / speed` in every pull request that changes the web client. The four numbers of each page and their limits stand in the summary of the run. The full results of Lighthouse are files of the run, kept for seven days; nothing is sent to a server outside.

1. `web/tools/speed/measure.mjs` starts the image as the browser tests do and signs in once by pressing the buttons. The token is only in the memory of the page and the mark "was signed in" belongs to one tab, so Lighthouse gets this very tab. That is why it is a library in `web/`: the ready-made action opens a tab of its own, which would show the page for signing in.
2. The browser really is slowed down (`devtools`). The usual way of Lighthouse, a fast load with a calculation behind it, gave the page for signing in 0.75 s, although the script that draws it alone needs longer on slow 4G.
3. Lighthouse waits until nothing long has run for 11 s, not 5.25 s as it does by itself. It needs 5 s of quiet for the blocking time, and one short task in between [left the number out](../lessons/ci/quiet-time-had-no-room.md). The numbers stay the same.
4. After each load the address and a part that only this page has are compared with what was wanted. Another page, a page without its content or a missing number refuses the pull request.
5. `web/tools/speed/judge.mjs` compares the numbers with the limits.

**The tool:** `lighthouse` and `puppeteer-core`, which drives the browser for it, are pinned to one version, because another one can measure differently. Both are only for tests, licence Apache 2.0, and are in no image. The browser is the one of the browser tests.

**What it does not see:** the time of the real services and of the real sign-in, clicks after the page is there, and pages that are not in the list.

## When the limits may change

- **Down:** whenever a page got lighter or quicker and stays so.
- **Up:** only in the pull request that needs it, with the reason and the new numbers in the table below. "The check is red" is no reason.
- **After a new version** of Lighthouse, of the browser or of the machines: measure `main` ten times with `npm run speed -- --times 10`, and set the limits anew when its numbers moved without a change of ours.

## Result

| Date | Page | All scripts | Largest content | Blocking time | Shift of the layout | Conditions |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-31 | Signing in | 177.4 kB | 3.06 to 3.07 s | 57 to 61 ms | 0.000 | Ten measurements of `main` in a row on a machine of GitHub, lowest to highest |
| 2026-12-31 | The cars | 177.4 kB | 4.94 to 4.96 s | 45 to 51 ms | 0.000 | The same |
| 2026-12-31 | One car | 213.3 kB | 6.14 to 6.16 s | 46 to 51 ms | 0.019 | The same |
| 2027-01-01 | Signing in | 177.4 kB | 3.12 to 3.15 s | 90 to 97 ms | 0.000 | Ten measurements in a row on another machine of GitHub, now with 11 s of quiet; none of the 90 loads lacks a number |
| 2027-01-01 | The cars | 177.4 kB | 5.06 to 5.08 s | 72 to 84 ms | 0.000 | The same |
| 2027-01-01 | One car | 213.3 kB | 6.26 to 6.29 s | 77 to 90 ms | 0.019 | The same |
| 2027-01-01 | What ends next | 178.7 kB | 5.09 to 5.17 s | 65 to 99 ms | 0.000 | Ten measurements in a row of this page alone, after #427 and the car as icon were in `main`; 11 s of quiet |
| 2027-01-01 | Signing in | 178.5 kB | 3.14 s | 93 ms | 0.000 | One measurement of all four pages, just before those ten |
| 2027-01-01 | The cars | 178.5 kB | 5.07 s | 61 ms | 0.000 | The same |
| 2027-01-01 | One car | 214.4 kB | 6.33 s | 92 ms | 0.019 | The same |

Tried by hand: 300 KB of script added to the list of cars, which the page for signing in loads too, gave 409.7 kB on both. Both were refused with the page and the number. A tab that had lost its sign-in was refused because the page for signing in was shown.

## When it is missed

`npx ng build --stats-json` in `web/` shows which library is large. Load it only on the page that needs it, or do without it. For a slow page, open its result of Lighthouse from the files of the run. Never raise a limit to get a green result.
