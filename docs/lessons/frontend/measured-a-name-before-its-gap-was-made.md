---
date: 2027-01-01
---
# A browser test measured the names of the fields before the page had made room for them

A test changed the language, waited until the new names were there and measured once whether one was cut off. Angular Material sets the width of the gap for a name that always stands above its field only after the browser has laid out the new text. In a probe all five names that had become longer counted as cut off at the moment of the change, in half of the runs also in the next frame, and never after that. One complete run failed, although nobody saw a name that stayed cut off.
**Rule:** what a test measures on the page after a change (widths, places) is checked with `expect.poll`, not once. Prove that the check still fails when the fault stays: put a text that is too long into the page and see it refused.
