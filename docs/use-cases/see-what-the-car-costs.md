# See what the car costs

**Who:** member
**Goal:** to know what a car costs, in all and for each kilometre, and what the money went to
**Before:** the member is signed in, has added the car and noted fills, expenses or papers with a price

## Steps

1. The member opens the car and chooses "What the car costs".
2. A large number is the sum of the last 12 months: this month and the eleven before it. Below stand the cost for each kilometre and over how many kilometres it was worked out.
3. They choose another time: this year, last year or everything.
4. Bars show which months were expensive, and the largest is named with its amount. "Everything" begins with the first month that cost something, goes to the end of this year and names years below the bars when there are more than twelve.
5. "By kind" says what the money went to, the largest amount first. A table below it has the amount of every month, the newest first.
6. They choose a kind, and the page with its entries opens: the fills, the expenses, the service history, or the car with its papers.

A reload, a bookmark and the back button open the time that was chosen.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 2 | The costs cannot be loaded | What did not work, and "Try again"; never that nothing was paid |
| 2 | There are no two different readings of the kilometres in this time | What is missing for the cost for each kilometre, and where to note it; never 0 |
| 2 | Nothing was paid in this time | That nothing was paid, and what to do; no number and no bars |
| 2 | The car is archived | Its costs as before |
| 3 | The answer for the time before comes late | Only the time chosen last |

## Rules behind it

WEB-002, WEB-003, WEB-031, WEB-032, WEB-033 and WEB-034 of `web`, CST-001 and CST-002 of `services/garage`

## Not part of it

- Comparing cars
- Only the entries of one kind or one time: the lists show all of theirs
- The loss of value of the car
