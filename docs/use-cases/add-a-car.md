# Add a car

**Who:** member
**Goal:** the car is in Volan, so that everything about it has a place
**Before:** the member is signed in

## Steps

1. The member signs in and chooses "Your cars" in the menu, then "Add a car". Whoever has no car yet finds "Add a car" on the first page after signing in too.
2. They write what they call the car and, if they like, its number plate, make, model, year and fuel. Make and model have to be in the lists of Volan; capitals, accents, spaces and hyphens do not matter.
3. They choose "Add the car".
4. The list says that the car was added, and shows it first.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | The list cannot be loaded | What did not work, and "Try again"; never that there are no cars |
| 3 | The name is missing or too long, another text is too long, or the year is not possible | At the field, what to write |
| 3 | The make is not in the list, or the model is not one of this make | Which of the two, and that it may be left empty. Everything typed is still there |
| 3 | The connection is lost | "The server does not answer." Everything typed is still there, and pressing again does not make a second car |

## Rules behind it

CAR-001, CAR-002, CAR-003 and CAR-009 of `services/garage`; WEB-001, WEB-002, WEB-003, WEB-004, WEB-005, WEB-011 and WEB-012 of `web`

## Not part of it

- [Opening and changing a car](open-and-change-a-car.md)
- [Archiving a car](archive-a-car.md)
