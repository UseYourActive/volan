# Open a car and change it

**Who:** member
**Goal:** what Volan knows about the car is right and complete
**Before:** the member is signed in and has added the car

## Steps

1. The member chooses the name of the car in "Your cars".
2. The page begins with what ends next: a large number of days until the next paper ends, or since it ended, and a line of the next twelve months with a mark for each paper that ends by then or has ended. Below stand the papers and the last expenses. With several cars, links at the top lead to the newest ones and to all.
3. Under "About the car" stands what is known: number plate, make, model, year and fuel. What is not known is left out.
4. They choose "Change the car" there and correct or complete the form. Another make empties the model.
5. They choose "Save the changes".
6. The page of the car says that the changes are saved, and shows them.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | The address names a car that does not exist or belongs to somebody else | "This car does not exist.", the same for both |
| 1 | The car cannot be loaded | What did not work, and "Try again" |
| 2 | The papers cannot be read | That it is not known what ends next, and "Try again" at the papers; never that there are none. The rest of the page stays |
| 2 | The car has no papers | That nothing ends yet, and to add the first one |
| 4 | The car is archived | That it is archived, and "Bring back" instead of the form |
| 5 | The car was archived meanwhile, for example in another window | The same. After "Bring back" everything typed is still there |
| 5 | A text is too long, or the year is before 1900 or after next year | At the field, what to write |
| 4 | The lists of makes and models cannot be loaded | That at the field, and "Try again". The car keeps its make and model, and the rest can be changed |
| 5 | The typed make or model is not in the list | At the field: choose from the list or leave it empty. What was typed before there were lists may stay as it is, with a hint |
| 5 | The change is refused or the connection is lost | What did not work. Everything typed is still there, and pressing again is safe |

## Rules behind it

CAR-001, CAR-003, CAR-004, CAR-005, CAR-007, CAR-009 and CAR-010 of `services/garage`; WEB-001, WEB-002, WEB-004, WEB-013, WEB-019, WEB-037, WEB-044 and WEB-045 of `web`

## Not part of it

- [Archiving a car](archive-a-car.md)
