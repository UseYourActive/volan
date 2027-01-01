---
date: 2027-01-01
---
# The second callback of one tap worked with the old draft

In the form of a car in the app somebody typed "A4" and tapped "A4 Allroad". The field then held "A4". The tap first kept the choice and then took the cursor away; leaving the field began with the draft the page was drawn with, found that "A4" is exactly one entry, and kept that one. In the same way a pasted text with a line break was sent without the text. All tests were green, because no played entry had a name that contains another one.
**Rule:** in Compose a callback holds the values of the last drawing, and several callbacks can run before the next one. What changes or sends a draft reads the newest one from where it is kept. A test calls two such actions in one `runOnUiThread`, and its played lists have a name that contains another one.
