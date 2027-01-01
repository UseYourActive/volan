# Add, change and archive a car, on the phone

**Who:** member
**Goal:** the cars in Volan are right, and the phone beside the car is enough for it
**Before:** the member is signed in to the Android app

## Steps

1. On the first page the member taps "Add a car".
2. They write what they call the car and, if they like, choose its make and model and write its number plate and year. The fuel is behind "More". Typing "au" or "ау" finds Audi; the model waits until the make is chosen.
3. They tap "Add the car". The first page says that the car was added and shows it in the list.
4. To correct something they open the car and tap "Change the car". The form shows what the service knows now. After "Save the changes" the page of the car shows the new values.
5. To put a car away they tap "Archive the car" on its page and say yes to the question. It leaves the list.
6. To have it back they tap "Archived cars" on the first page, open the car and tap "Bring back".

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 2 | There is no connection when the form opens | That above the form. When the connection is back, the sentence goes |
| 4 | There is no connection when they tap "Change the car" | "The server does not answer. Check your connection and try again." and "Try again". The form comes only when the car could be read |
| 2, 4 | The list of makes or models cannot be loaded | That at the field, and "Try again". The rest can be saved |
| 3, 4 | Something typed is wrong, or a make or model is not from the list | At the field, what to write; the first wrong one is shown. Nothing is sent. What the car had before there were lists may stay |
| 3, 4 | The service refuses it or its answer gets lost | What did not work, and everything typed is still there. Pressing again does not make a second car |
| 2, 4 | They go back with something typed | A question before it is thrown away |
| 2, 4 | Android ends the app in the background, or the sign-in runs out | The form with everything typed, and "We kept what you typed. Check it and save.", only for the same person |
| 4 | The car was archived meanwhile | That it is archived, and "Bring back". Afterwards everything typed is still there |
| 4, 5, 6 | The car does not exist, or belongs to somebody else | "This car does not exist.", and it leaves the phone |

## Rules behind it

AND-038 to AND-047 of `android`; CAR-001 to CAR-007, CAR-009 and CAR-010 of `services/garage`

## Not part of it

- The same in the browser: [add](add-a-car.md), [change](open-and-change-a-car.md), [archive](archive-a-car.md)
- Adding or changing something without a connection: the phone stores nothing that the service does not have
- Papers, fuel and expenses of a car; until the app has them it is done in the browser
