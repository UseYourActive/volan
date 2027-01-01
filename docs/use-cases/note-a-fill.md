# Note a fill

**Who:** member
**Goal:** a fill is in Volan before the member leaves the pump, and the list says what the car consumes
**Before:** the member is signed in and has added the car

## Steps

1. The member opens the car. Under the link "Fuel and consumption" they see the last consumption. They choose the link.
2. The fills are there, newest first: day, kilometres, amount, price and consumption. They choose "Note a fill".
3. Today, the fuel of the last fill and "Filled up completely" are filled in, and the last kilometres are named. They write the kilometres, the amount and what they paid. A comma and a point both work.
4. The price of one litre is shown while they type. It is the same as at the pump, or a number is wrong.
5. They choose "Note the fill". The list says that it was noted, and shows the consumption or why there is none.
6. To correct or delete a fill they choose its day. Before it is deleted the page asks, because it cannot be brought back.

An electric car is measured in kWh, one that drives with CNG in kilograms.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | The fills cannot be loaded | What did not work, and "Try again". The rest of the car is there |
| 2 | The consumption cannot be calculated | Why: not filled up, a fill before is missing, no kilometres in between, or the first full tank |
| 2 | The reason depends on older fills that are not shown yet | "Cannot be calculated". When "Show more" has brought those fills, the reason is there |
| 2 | The car is archived | Its fills, without a way to change them |
| 3 | An earlier fill was forgotten | "I forgot to note a fill before this one": then no wrong consumption is calculated |
| 5 | A value is not possible | At the field, what to write. Nothing is sent |
| 5 | The kilometres do not fit the other fills | At the field of the kilometres, that they or the day are wrong. Everything typed is still there |
| 5 | The connection is lost | What did not work. Everything typed is still there, and pressing again does not make a second fill |
| 5 | The sign-in ran out | After signing in the form is there again with everything typed |

## Rules behind it

FUE-001 and FUE-002 of `services/garage`; WEB-002, WEB-004, WEB-016, WEB-020 and WEB-021 of `web`

## Not part of it

- Diagrams, and reading the receipt from a photo
- [What the car costs](see-what-the-car-costs.md) altogether
