# Renew a paper

**Who:** member
**Goal:** the new insurance, inspection, vignette or tax of a car is in Volan, and the page of the car says when it ends
**Before:** the member is signed in and has added the car

## Steps

1. The member opens the car, from "Your cars" or from [what ends next](see-what-ends-next.md). Under "Papers" they see the current paper of each kind, what ends first on top, with the day it ends and how far away that is.
2. They choose "Renew the insurance". For a kind that has no paper yet it is "Add an insurance", for a tax "Add the next tax".
3. The form of this kind opens; the kind stands in its title. What follows from a choice is filled in, and they change what is different:
   - **Vignette:** it begins on the day after the old one ends, or today when that has passed, with the sort of the old one; whoever comes from a reminder chooses it. The last day and the price follow from the sort, the first day and, for one day, the hour. A weekend begins on its Friday. For a first vignette they choose the sort.
   - **Inspection:** it was done today. They choose the result, and can add the kilometres. Until when the next one is due follows from the result and the day, but the day on the protocol counts. A failed one has no last day. For a new car that was not inspected yet they give the day of its first registration.
   - **Insurance:** it begins on the day after the old one ends, or today when that has passed, and is good for a year. They can add the insurer, whose name is offered while they type, and the number of the policy, and choose whether it is paid in 1, 2 or 4 parts. A sentence says when it ends and until when each part is paid. When a new one begins today or earlier, its first part is ticked as paid.
   - **Tax:** it is for the year after the last one, or for this year when there is none. They choose whether it is paid at once or in two parts. A sentence says until when, and until which day it costs less at once, as long as that day has not passed.

   A note can be added to each of them, behind "More". There are also the station and the price of an inspection, the last day of an insurance, and the days of the parts of an insurance or a tax, each with a tick for "paid".
4. They choose "Add the paper". For a vignette that begins today, this and the sort are all there is to do.
5. The page of the car says that the paper was added, and shows its last day, and the sort of a vignette, or the result and the kilometres of an inspection. Of each kind the one that ends last is shown there. The old one is under "Earlier papers".
6. Below an insurance or a tax stand the parts that are not paid, each with its day. They press "Paid" when they have paid one, and can take that back for as long as the page is open, later in the form of the paper. When all are paid, the page says so.
7. To correct or delete a paper they choose its name. Before it is deleted the page asks, because it cannot be brought back.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | The papers cannot be loaded | What did not work, and "Try again". The rest of the car is there |
| 1 | The car is archived | Its papers and their open parts, without a way to change them |
| 3 | The new paper begins later than today | Also the line "Begins on" with the day; the paper that still counts today is under "Earlier papers" |
| 3 | Working out the days and the price takes long | That it is being done; the days and the price of an earlier choice are gone, those they typed stay |
| 3 | The days and the price cannot be worked out | That this did not work. They type them and go on |
| 3 | The address names no kind, or an unknown one | The four kinds to choose from |
| 4 | The last day is before the first one, or a value is not possible | At the field, what to choose or write. Nothing is sent |
| 4 | The connection is lost | What did not work. Everything typed is still there, and pressing again does not add a second paper |
| 4 | The sign-in ran out | After signing in the form is there again with everything typed |
| 4 | The car was archived meanwhile | That it is archived. "Back to the car" leads to "Bring back" |
| 6 | The service refuses the tick | Why. The part stays open |
| 6 | The day of a part of an insurance has passed, and the insurance itself has not ended | That the insurer may end it, from 15 days after that day when the policy says so, and that the policy counts |
| 6 | A renewed paper still has a part that is not paid | "Earlier papers" is open from the beginning, with the part and "Paid" |
| 7 | They change the sort, the hour, the result, the year, the number of parts or the first day, and Volan cannot find out whether the stored days and the price were typed by hand | The stored values, with a sentence that asks to check them. Only the last day of a tax, which has no field, does not come back for another year or another number of parts when a new one is proposed: that one counts, or the day of a part that is later. For another year without a proposal it follows from the days of the parts. Nothing is saved before this sentence is there |

## Rules behind it

PAP-001 and PAP-002 of `services/garage`; WEB-002, WEB-004, WEB-016, WEB-017, WEB-018, WEB-019, WEB-036, WEB-038 and WEB-039 of `web`

## Not part of it

- [What ends next over all cars](see-what-ends-next.md)
- [The reminder before a paper ends](get-reminded-of-a-paper.md), which also leads to the form
