---
date: 2027-01-01
---
# The button moved away while it was pressed

The browser test `fuel` typed a wrong amount and clicked the button that sends the form. Once, under load, nothing was sent. The press took the focus from the field, the field explained what was wrong, and the page grew by several lines. The button was no longer below the pointer at the release, so the browser saw no click. A person who presses a little longer loses the click too.
**Rule:** the button that sends a form has `appSteadyPress`, which keeps the focus in the field until the click. A test that fails only sometimes is looked at with its picture and trace first: here the message was there, but not the one that only sending brings. `web/e2e/press.spec.ts` presses slowly, so the fault shows every time.
