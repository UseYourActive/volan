---
date: 2027-01-01
---
# The arrow key came before the new suggestions were ready

A browser test typed, saw the new suggestion and pressed the arrow down at once. Under load no entry became active. Angular Material forgets the active entry of a `MatAutocomplete` in a timer of its own after the options changed (`_resetActiveItem`), so a key pressed before that timer is lost.
**Rule:** a browser test that goes through suggestions with the arrow keys lets that timer pass after the list changed, and checks that the entry is active before it presses Enter. `pick` in `web/e2e/cars.spec.ts` shows how.
