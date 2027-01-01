# See what ends next

**Who:** member
**Goal:** to know within seconds which paper of any car has ended or ends next, without opening each car
**Before:** the member is signed in

## Steps

1. The member signs in and is at "What ends next"; from every other page the menu and the name "Volan" lead there.
2. A large number says how many days are left until the next paper ends, or since when it has ended, with its car and the day.
3. Below stand the papers of all cars, what ended first on top, then what ends soonest. "Ended" or "Soon" stands beside each that has ended or ends within 30 days.
4. Under "Your cars" each car stands with the kinds of paper that were not added yet.
5. They choose a paper or a car, and its page opens. There they [renew the paper](renew-a-paper.md) or add the one that is missing.

Both lists show 20 at first, and "Show more" shows the next ones. Archived cars and earlier papers are not there.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 1 | It cannot be loaded | What did not work, and "Try again"; never that there is nothing |
| 2 | There is no car yet | What to do first, and "Add a car" |
| 2 | There are cars, but no papers | That there are none yet, and the cars to open |
| 2 | Every paper ends later than in 30 days | "Nothing ends within 30 days.", and what ends then |
| 2 | The page stayed open over night | The days of the new day, as soon as they look at it again |
| 3 | There are more than 100 papers | The 100 that end first |

## Rules behind it

PAP-015 and PAP-016 of `services/garage`; WEB-002, WEB-003, WEB-028, WEB-029 and WEB-030 of `web`

## Not part of it

- Reminders before a paper ends
- Choosing which kinds a car needs
