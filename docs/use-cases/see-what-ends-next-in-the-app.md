# See what ends next, on the phone

**Who:** member
**Goal:** they know which paper of which car ends next, also where there is no connection
**Before:** the member is signed in to the Android app

## Steps

1. The member opens the app.
2. "What ends next" shows the paper that ends first as one large number, and below it the others: what has ended comes first, and what ends within 30 days says "Ends soon". A part of an insurance or a tax that is not paid stands there too, with "Payment due" and its day. Papers that end later may be hidden at first: then "Show more papers" shows them.
3. They see all their cars under "Your cars". More are read while they scroll.
4. They tap a paper or a car, and the page of the car shows number plate, make, model, year and fuel.
5. They pull the page down to read it again.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | There is no connection, but the app read the cars before | When they were last read, what did not work, and the cars and papers. The days left are counted from today |
| 1 | There is no connection and nothing was read before | "Your cars could not be read, and nothing is kept on this phone yet.", and "Try again" |
| 2 | There is no car | "There is no car in your list. Add one.", and the button "Add a car" |
| 3 | The next cars cannot be read | What did not work, at the end of the list; the cars before stay |
| 4 | The car does not exist any more | "This car does not exist.", and it leaves the list |
| 4 | The car was archived meanwhile | On which day, and "Bring back"; it leaves the list |

## Rules behind it

AND-027 to AND-035 and AND-037 of `android`

## Not part of it

- [Adding, changing and archiving a car](keep-the-cars-on-the-phone.md)
- Papers in the app; until then they are added and renewed in the browser: [renew a paper](renew-a-paper.md)
- Signing out removes everything the phone kept, so the next person sees nothing of it
