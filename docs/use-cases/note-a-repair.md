# Note a repair

**Who:** member
**Goal:** a repair is in the service history of the car, to be shown at the workshop or when the car is sold
**Before:** the member is signed in and has added the car

## Steps

1. The member opens the car and chooses "Expenses and service history".
2. The expenses are there, newest first, by month with the sum of each. "Service history" shows only maintenance, repairs and tyres; "All" shows parking, tolls, washes, fines and everything else too.
3. They choose "Note an expense" and the kind "Repair". Workshop and kilometres are asked for right after what it was for; for parking they stand at the end. Both may stay empty.
4. Today is filled in. They write what it was for and what they paid, and can add a note. A comma and a point both work.
5. They choose "Note the expense". The list says that it was noted, and shows it.
6. To correct or delete an expense they choose its title. Before it is deleted the page asks, because it cannot be brought back.

A reload, a bookmark and the back button open the list that was chosen.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 2 | The expenses cannot be loaded | What did not work, and "Try again" |
| 2 | Nothing is there yet | What belongs into this list |
| 2 | A month goes on after what is shown | "Not all shown yet" instead of a sum. When "Show more" has brought the rest, the sum is there |
| 2 | The car is archived | Its expenses, without a way to change them |
| 5 | A value is missing or not possible | At the field, what to write. Nothing is sent |
| 5 | What was noted does not belong to the service history, but they came from there | The list "All", where it is seen |
| 5 | The connection is lost | What did not work. Everything typed is still there, and pressing again does not make a second expense |
| 5 | The sign-in ran out | After signing in the form is there again with everything typed |

## Rules behind it

WEB-002, WEB-004, WEB-016, WEB-023, WEB-024 and WEB-025 of `web`, EXP-001 and EXP-002 of `services/garage`

## Not part of it

- Printing and export
- Photos of the bill
- [What the car costs](see-what-the-car-costs.md) altogether
