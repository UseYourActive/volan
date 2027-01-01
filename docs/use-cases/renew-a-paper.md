# Renew a paper

**Who:** member
**Goal:** the new insurance, inspection, vignette or tax of a car is in Volan, and the page of the car says when it ends
**Before:** the member is signed in and has added the car

## Steps

1. The member opens the car, from "Your cars" or from [what ends next](see-what-ends-next.md). Under "Papers" they see the current paper of each kind, what ends first on top, with the day it ends and how far away that is.
2. They choose "Renew the insurance". For a kind that has no paper yet it is "Add an insurance", for a tax "Add the next tax".
3. The form is filled in: the same kind, beginning on the day after the old paper ends, and good for a year. They change what is different, and can add the price and a note.
4. They choose "Add the paper".
5. The page of the car says that the paper was added, and shows its last day. The old one is under "Earlier papers".
6. To correct or delete a paper they choose its name. Before it is deleted the page asks, because it cannot be brought back.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | The papers cannot be loaded | What did not work, and "Try again". The rest of the car is there |
| 1 | The car is archived | Its papers, without a way to change them |
| 3 | The new paper begins later than today | Also the line "Begins on" with the day; the paper that still counts today is under "Earlier papers" |
| 4 | The last day is before the first one, or a value is not possible | At the field, what to choose or write. Nothing is sent |
| 4 | The connection is lost | What did not work. Everything typed is still there, and pressing again does not add a second paper |
| 4 | The sign-in ran out | After signing in the form is there again with everything typed |
| 4 | The car was archived meanwhile | That it is archived. "Back to the car" leads to "Bring back" |

## Rules behind it

PAP-001 and PAP-002 of `services/garage`; WEB-002, WEB-004, WEB-016, WEB-017, WEB-018 and WEB-019 of `web`

## Not part of it

- [What ends next over all cars](see-what-ends-next.md)
- Reminders before a paper ends: the service makes them, no page shows them yet
