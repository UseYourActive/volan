---
date: 2027-01-01
---
# A browser test reloaded before the next page was there

A test clicked "Change the car" and called `page.reload()` without waiting for the form. The code of the form was still on its way, so the address was still that of the car: the browser loaded the page of the car again, and the test looked there for a field of the form. It happened once in a complete run. With the code of the pages 0.3 seconds late it failed 3 of 3 times, and with the wait below it passed 3 of 3 times.
**Rule:** after a click that leads to another page, wait for something that only that page has, and only then call `page.reload()` or read `page.url()`.
