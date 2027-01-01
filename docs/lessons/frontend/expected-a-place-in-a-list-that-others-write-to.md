---
date: 2027-01-01
---
# A browser test expected its car in the first row of a list that other tests write to

The test signed in as Ben, added a car and expected it in the first row. All browser tests run side by side against one played server, and most tests that add a car do it as Ben. When another one added a car at the same moment, that car stood first, and about one run in twenty failed although the page was right.
**Rule:** a test that checks a place or a number in a list needs a list that no other test writes to: `asNewPerson` in `web/e2e/pages.ts`, for the played services only. Put an older entry in first, because the only entry of a list stands first in any order. A test that needs neither place nor number finds its entry by its own name.
