# Add a car

**Who:** member
**Goal:** the car is in Volan, so that everything about it has a place
**Before:** the member is signed in

## Steps

1. The member signs in and chooses "Your cars" in the menu, then "Add a car". Whoever has no car yet finds "Add a car" on the first page after signing in too.
2. They write what they call the car and, if they like, its number plate, make, model, year and fuel. They type a part of the make, such as "au" or "ау", and choose it from the list, then the model from the models of this make. Capitals, accents, spaces and hyphens do not matter.
3. They choose "Add the car".
4. The list says that the car was added, and shows it first.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | The list cannot be loaded | What did not work, and "Try again"; never that there are no cars |
| 3 | The name is missing or too long, another text is too long, or the year is not possible | At the field, what to write |
| 2 | The lists cannot be loaded | That at the field, and "Try again". The car can be added without make and model |
| 2 | The make or model is missing in the list | A link that opens a report at GitHub with the make and what was typed, and nothing else about the car. The report is public and needs an account there |
| 3 | The typed make or model is not in the list | At the field: choose from the list or leave it empty. Nothing is sent |
| 3 | The connection is lost | "The server does not answer." Everything typed is still there, and pressing again does not make a second car |

## Rules behind it

CAR-001, CAR-002, CAR-003 and CAR-009 of `services/garage`; WEB-001, WEB-002, WEB-003, WEB-004, WEB-005, WEB-011, WEB-012 and WEB-037 of `web`

## Not part of it

- [Opening and changing a car](open-and-change-a-car.md)
- [Archiving a car](archive-a-car.md)
