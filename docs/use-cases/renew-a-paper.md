# Renew a paper

**Who:** member
**Goal:** the new insurance, inspection, vignette or tax of a car is in Volan, and the page of the car says when it ends
**Before:** the member is signed in and has added the car

## Steps

1. The member opens the car, from "Your cars" or from [what ends next](see-what-ends-next.md). Under "Papers" they see the current paper of each kind, what ends first on top, with the day it ends and how far away that is.
2. They choose "Renew the insurance". For a kind that has no paper yet it is "Add an insurance", for a tax "Add the next tax".
3. The form of this kind opens; the kind stands in its title. What follows from a choice is filled in, and they change what is different:
   - **Vignette:** it begins on the day after the old one ends, or today when that has passed, with the sort of the old one. The last day and the price follow from the sort, the first day and, for one day, the hour. A weekend begins on its Friday. For a first vignette they choose the sort.
   - **Inspection:** it was done today. They choose the result, and can add the kilometres. Until when the next one is due follows from the result and the day, but the day on the protocol counts. A failed one has no last day. For a new car that was not inspected yet they give the day of its first registration.
   - **Insurance and tax:** they begin on the day after the old one ends, or today when that has passed, and are good for a year.

   A note can be added to each of them, for a vignette and an inspection behind "More", and there also the station and the price of an inspection.
4. They choose "Add the paper". For a vignette that begins today, this and the sort are all there is to do.
5. The page of the car says that the paper was added, and shows its last day, and the sort of a vignette, or the result and the kilometres of an inspection. Of each kind the one that ends last is shown there. The old one is under "Earlier papers".
6. To correct or delete a paper they choose its name. Before it is deleted the page asks, because it cannot be brought back.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | The papers cannot be loaded | What did not work, and "Try again". The rest of the car is there |
| 1 | The car is archived | Its papers, without a way to change them |
| 3 | The new paper begins later than today | Also the line "Begins on" with the day; the paper that still counts today is under "Earlier papers" |
| 3 | Working out the days and the price takes long | That it is being done; the days and the price of an earlier choice are gone, those they typed stay |
| 3 | The days and the price cannot be worked out | That this did not work. They type them and go on |
| 3 | The address names no kind, or an unknown one | The four kinds to choose from |
| 4 | The last day is before the first one, or a value is not possible | At the field, what to choose or write. Nothing is sent |
| 4 | The connection is lost | What did not work. Everything typed is still there, and pressing again does not add a second paper |
| 4 | The sign-in ran out | After signing in the form is there again with everything typed |
| 4 | The car was archived meanwhile | That it is archived. "Back to the car" leads to "Bring back" |
| 6 | They change the sort, the hour, the result or the first day, and Volan cannot find out whether the stored last day and price were typed by hand | The stored values, with a sentence that asks to check them. Nothing is saved before this sentence is there |

## Rules behind it

PAP-001 and PAP-002 of `services/garage`; WEB-002, WEB-004, WEB-016, WEB-017, WEB-018, WEB-019 and WEB-036 of `web`

## Not part of it

- [What ends next over all cars](see-what-ends-next.md)
- Reminders before a paper ends: the service makes them, no page shows them yet
