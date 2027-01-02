---
date: 2026-12-31
---
# A browser test opened a page while the browser still put up its error page

A test refused the address to which signing out leads (`route.abort()`), waited only until it was asked for, and called `page.goto`. When the error page of the browser arrived in between, `goto` failed with "interrupted by another navigation to chrome-error://chromewebdata/". It happened once in a complete run and never in 60 repetitions; with `goto` directly after the event `requestfailed` it failed 30 of 30 times.
**Rule:** after refusing an address that the page itself goes to, wait for the error page before the next step: `await page.waitForURL('chrome-error://**')`.
