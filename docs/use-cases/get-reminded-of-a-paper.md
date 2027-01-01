# Get reminded of a paper

**Who:** member
**Goal:** they deal with a paper before it ends, or with a part before it is due, without having looked for it
**Before:** the member is signed in, and a deadline of a car in use comes near: Volan makes a reminder 30, 7 and 1 days before it

## Steps

1. The member opens Volan in the browser. Beside "What ends next" in the menu stands how many reminders are open, on every page.
2. At "What ends next" the open reminders stand above everything else, the soonest first: the car, the kind of paper, how many days are left and the day. One for a part of an insurance or a tax says "Payment due".
3. They deal with one:
   - **Renew:** the [form of its kind](renew-a-paper.md) opens, for a tax with "Add the next tax". For a vignette they choose the sort. Once the new paper is added, the reminder is gone.
   - **Paid**, only for a part: the part is marked as paid and the reminder is gone.
   - **Seen:** the reminder is gone. The paper stays under "What ends next", and at the next step, such as 7 days before, there is a new reminder.
4. After "Paid" and "Seen" the page says what was done, and the number in the menu is smaller. Without open reminders there is neither a list nor a number.

Five are shown at first, and "Show more reminders" shows the next ones. Whoever comes back to the page after a minute or more sees the reminders of that moment.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 2 | The reminders cannot be read | That there may be some, what did not work, and "Try again". What ends next is there. The menu has no number |
| 3 | "Seen" or "Paid" is refused | Why, below the reminder, which stays |
| 3 | The paper was renewed somewhere else meanwhile | The reminder, until the reminders are read again |

## Rules behind it

REM-001, REM-002 and REM-003 of `services/garage`; WEB-002, WEB-040, WEB-041 and WEB-042 of `web`

## Not part of it

- Messages of the browser or of the phone: nothing is heard while Volan is closed ([#2](https://github.com/UseYourActive/volan/issues/2))
- Choosing how many days before a paper ends the reminder comes
