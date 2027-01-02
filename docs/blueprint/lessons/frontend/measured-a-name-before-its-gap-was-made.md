---
date: 2027-01-01
---
# A browser test measured the names of the fields before the page had made room for them

A test changed the language, waited for the new names and measured once whether one was cut off. Angular Material sets the gap for the name of a field only after the browser has laid out the new text, so names that had become longer counted as cut off for a moment, and now and then a run failed.
**Rule:** what a test measures on the page after a change (widths, places) is checked with `expect.poll`, not once. Prove that the check still fails when the fault stays: put a text that is too long into the page and see it refused.
