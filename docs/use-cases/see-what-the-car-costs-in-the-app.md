# See what the car costs, on the phone

**Who:** member
**Goal:** they know what a car costs, in all and for 100 kilometres, also where there is no connection
**Before:** the member is signed in to the Android app, and the car is in their list

## Steps

1. The member opens the car and chooses "What the car costs".
2. A large number is the sum of the last 12 months: this month and the eleven before it. Below stand the cost for 100 kilometres and over how many kilometres it was worked out.
3. They choose another time: this year, last year or everything.
4. Bars show which months were expensive, and the largest is named with its amount. "Everything" begins with the first month that cost something and goes to the end of this year.
5. "By kind" says what the money went to, the largest amount first. "Month by month" has the amount of every month, the newest first; a screen reader reads each month with its amount.
6. They pull the page down to read it again.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 2 | There is no connection, but this time was read before | When it was last read, what did not work, and the costs as they were then |
| 2 | There is no connection, and this time was never read | "The costs of this time could not be read, and nothing is kept on this phone yet.", and "Try again"; never that nothing was paid |
| 2 | There are no two different readings of the kilometres in this time | That two are needed, and where to note them; never 0 |
| 2 | Nothing was paid in this time | That nothing was paid, and what to do; no number and no bars |
| 2 | The service says that the person has no such car | "This car does not exist."; the car and its costs leave the phone |
| 3 | The answer for the time before comes late | Only the time chosen last |

## Rules behind it

AND-038 to AND-045 of `android`, CST-001 and CST-002 of `services/garage`

## Not part of it

- Noting a fill or an expense in the app; until then it is done in the browser: [note a fill](note-a-fill.md), [note a repair](note-a-repair.md)
- The entries behind a kind; [the page in the browser](see-what-the-car-costs.md) leads to them
- Comparing cars
