---
date: 2026-12-31
---
# A browser test counted requests before the browser had reported them

A test let an hour pass with `page.clock.runFor` and checked in the next line that the page had asked the sign-in. The browser reports a request to the test a little later, so about one run in sixteen failed although the page was right.
**Rule:** what a test collects from events of the page (`page.on('request')`) is checked with `expect.poll`, or after waiting for the answer of that request. Repeat a new test that moves the clock before handing it in: `npx playwright test <file> -g "<name>" --repeat-each=30`.
