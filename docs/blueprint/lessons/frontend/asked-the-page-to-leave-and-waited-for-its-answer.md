---
date: 2027-01-01
---
# A browser test asked the page to leave, and waited for the answer of that page

A test pressed "back" with `page.evaluate(() => history.back())`. The next page sometimes came before the answer of the old one, and `evaluate` failed with "Execution context was destroyed", although the client did the right thing. One complete run was green, the next one failed once; repeated alone with four workers, 27 of 48 runs failed.
**Rule:** go through the history with `page.goBack({ waitUntil: 'commit' })` and `page.goForward({ waitUntil: 'commit' })`, which wait for the other page and not for an answer of this one. Without `waitUntil`, `goBack` waits for a load that never comes when the browser brings the page out of its cache. Repeat a new test that leaves the page before handing it in: `npx playwright test <file> --repeat-each=12 --workers=4`.
