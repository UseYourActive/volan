# Archive a car and bring it back

**Who:** member
**Goal:** a car that is sold or not used any more is out of the list, and its history is kept
**Before:** the member is signed in and has added the car

## Steps

1. The member opens the car and chooses "Archive the car" at the end of its page.
2. The page asks whether to do it, and says what it means.
3. They choose "Archive the car" once more.
4. The page says that the car is archived, and since when. It is no longer in "Your cars".
5. To have it back they choose "Archived cars" below the list, open the car and choose "Bring back".
6. The car is in the list again, at its old place, and can be changed.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 3 | They choose "Keep it in the list" or press Escape | The page of the car as before; nothing has changed |
| 3, 5 | The connection is lost | What did not work. Pressing again is safe |
| 5 | They try to change the car before it is back | That it is archived, and "Bring back" instead of the form |

## Rules behind it

CAR-001, CAR-003, CAR-006 and CAR-007 of `services/garage`; WEB-001, WEB-002, WEB-004 and WEB-014 of `web`

## Not part of it

- Deleting a car for good: [question Q4](../open-questions.md)
