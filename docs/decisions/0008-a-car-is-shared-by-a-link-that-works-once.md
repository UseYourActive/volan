---
status: accepted
date: 2027-01-01
---
# The owner shares a car by a link that works once, and its position never comes with it

## Problem

A car has one owner, and everybody else gets 404. In a family one person looks after a car that another one drives: either both use one account, or fills are missing and only the owner knows when the vignette ends. Sharing changes who may see what, the most important promise of the project, and nine tickets of [epic #357](https://github.com/UseYourActive/volan/issues/357) build on it. Without one line for all of them, one forgotten check opens a car.

What limits the choice, read in the code on 2027-01-01:

- Garage knows a person only by the claim `sub`. The access token carries no name and no address, and only `invite.mjs` reads the list of invited people in Keycloak.
- Every question about a car goes through `CarBF`, and each of its queries asks for the owner; the only exception came with #46, for the run that makes reminders, and no request reaches it. Since #359 there is a second one, `CarBF.lockForSharing`, which locks the car when a code is used or a person leaves. Since #360 reading the car, its papers, fills, expenses and costs asks `CarBF.getToRead`, which also lets in whoever has the car. Everything else still asks for the owner.

## What matters

1. Nobody sees a car, and above all its position, without a clear yes of the owner
2. Ending works at once
3. No new personal data where it is not needed, and no member learns who else is invited
4. Little to operate

## Decision

Built so far, in the service only: making, changing, taking over and ending a sharing ([#359](https://github.com/UseYourActive/volan/issues/359)), and reading a shared car ([#360](https://github.com/UseYourActive/volan/issues/360)). Until #361 "may add entries" opens no more than "looks only" and gets 403 for adding; until #367 the picture and the text for parking answer 404. The other tickets of the epic build the rest.

### How somebody gets in

The owner makes a link for one car in Volan and sends it with an app of their own. Whoever opens it, signs in and says yes has the car.

- The link MUST work once and for at most 7 days, and the owner MUST be able to take it back before. A car has at most 10 links that wait and people who have it, together.
- Taking a car over MUST need the role `member`. So only invited people get in, and the link is no invitation to Volan.
- The code of the link has 32 random bytes. The service MUST keep only its SHA-256 and show it once. In the link it stands behind `#`, because a browser does not send that part to a server. Opening the link alone MUST NOT take the car over.
- A code that is unknown, used, taken back or too old MUST get the same answer.

### Who may do what

The owner chooses one of two rights, "looks only" or "may add entries", and can change it later. "404" is the answer for a car that does not exist.

| | Owner | May add entries | Looks only | Sharing ended | Stranger |
| --- | --- | --- | --- | --- | --- |
| The car: name, plate, make and the rest | Reads, changes, archives | Reads; a change gets 403 | Reads; a change gets 403 | 404 | 404 |
| Papers | Reads, adds, changes, deletes | Reads; a change gets 403 | Reads; a change gets 403 | 404 | 404 |
| Fills | Reads and adds; changes and deletes every one | Reads and adds; changes and deletes their own, 403 for others | Reads; a change gets 403 | 404, also for their own | 404 |
| Expenses and service history | As for fills | As for fills | As for fills | 404, also for their own | 404 |
| Costs | Reads | Reads | Reads | 404 | 404 |
| Attachments | Reads, adds, deletes | 404 | 404 | 404 | 404 |
| Picture of the car | Reads, replaces, removes | Reads; a change gets 403 | Reads; a change gets 403 | 404 | 404 |
| Imports, and the check before one | Checks, imports, takes back | 404 | 404 | 404 | 404 |
| Reminders | Gets them | Gets them after a wish of their own, off at first | The same as "may add entries" | None; 404 for one named by its id | None; 404 for one named by its id |
| Position and trips | Reads | Nothing, until the owner gives a yes of its own for it | The same as "may add entries" | Nothing | Nothing |
| The text for parking | Reads | Reads | Reads | 404 | 404 |
| "What ends next" | Has the car | Has the car | Has the car | Does not have it | Does not have it |
| The sharing itself: list, links, rights, ending | Everything | 404; only leaves the car | 404; only leaves the car | 404 | 404 |

- **New ways in are closed at first.** An operation that says nothing about sharing MUST be for the owner only, with 404 for everybody else. So `CarBF.get` and `getForChange` stay for the owner, and sharing gets questions of its own beside them.
- **403 or 404:** 403 is only for changing something that the person may read; it tells them nothing new. Everything that is not offered to them answers 404, as it does to a stranger. That is why the list of sharings answers 404: who else has the car is not their business.
- An archived car stays readable for those who have it. Nobody adds, changes or deletes an entry until the owner brings it back.
- Attachments stay with the owner for two reasons: nothing scans them for viruses, because only the person who uploaded a file gets it, and a photo can hold the position where it was taken.
- Every operation with `{carId}` MUST have its row in one test, for a stranger, both rights and an ended sharing. The test MUST fail when the contract has an operation without a row ([#360](https://github.com/UseYourActive/volan/issues/360)).

### Names

The owner types what the person is called on this car, for example "Mum". Volan MUST NOT ask for a real name. Each fill and expense says who made it: "you", the owner, or this typed name. Everybody who may read the car sees the names at its entries. The `sub` of a person MUST NOT be in an answer.

### Position and trips

Sharing a car MUST NOT share its position. Position and trips are off at first for each person, and MUST need a separate yes of the owner for this person and this car. It ends with the sharing, and a new sharing begins without it. The service `trips` MUST ask for this yes itself and MUST NOT conclude it from the sharing. Until the yes exists, `trips` answers only the owner.

### How another service hears of a sharing

Not at all for now: sharing, changing a right and ending write no event. When another service has to answer somebody who is not the owner, it MUST ask garage, through a contract, while it answers, and without an answer it MUST show nothing. An event alone is not enough: it arrives up to 6 seconds later, and later still when the reader is away ([decision 0007](0007-readers-fetch-events-over-http.md)). Until then the position would stay open after the end.

### How it ends

The owner ends a sharing, or the person leaves the car. Every request for the car that begins after that MUST get 404, and no list has the car any more. So the right MUST be read from the database at each request, never from a token or a cache. Ending and every change of an entry lock the row of the car: an entry is saved before the end, or not at all.

Entries stay with the car and keep the name. The same person can be let in again with a new link; all their entries then show the newest name.

Taking back an invitation to Volan does not end a sharing. The person cannot sign in any more, and a token they still have works for up to 10 minutes; invited again, they have the car again.

### What is kept about a person

| What | Until when |
| --- | --- |
| The typed name, the right, and when the car was taken over and the sharing ended | As long as the car, also after the end, because entries show the name |
| The `sub` of the person, for the sharing | The same |
| A link that nobody used: typed name, right, SHA-256 of the code | Deleted when the owner takes it back. One that ran out: until the next link for this car is made, or as long as the car |
| Who made a fill or an expense (`sub`) | As long as the entry |
| The wish for reminders | Until the end of the sharing |
| Which reminders this person has seen | As long as the reminder |
| The copy the app keeps for reading without a connection | After the end, until the app next reaches the service |

Nothing else is kept: no real name, no address, and not when somebody looked at the car. Neither the code nor the typed name gets into a log or an event. How a whole car is deleted for good is question Q4 in the [open questions](../open-questions.md); its sharings MUST go with it.

## The options compared

| | A link that works once (chosen) | A list of all members | Typing the mail address |
| --- | --- | --- | --- |
| 1. A clear yes of the owner | Yes, for whoever has the link and is invited | Yes, for exactly this person | Yes, for exactly this address |
| 2. Ends at once | Yes | Yes | Yes |
| 3. Personal data | A typed name and a `sub` | Every member sees who is invited | Garage handles addresses, and the answer tells who is invited |
| 4. To operate | Nothing new | Garage needs rights of an administrator in Keycloak, and Keycloak has to be up | The same |

- **For the chosen one:** garage needs no list of people and no access to Keycloak. **Against it:** whoever forwards the link lets another member in.

## Rejected

- **A list of all members to choose from.** Good, because it is the wish of idea #334, and nobody can forward it. Bad, because every member would see who else is invited, and garage would hold rights of an administrator in Keycloak only to fill a list.
- **Typing the mail address.** Good, because people know it from other apps, and it names exactly one person. Bad, because garage has to ask Keycloak and handle addresses, and the answer tells whether an address is invited.
- **One account for the family, as today.** Good, because nothing has to be built. Bad, because nobody knows who made an entry, and ending it means taking the account from everybody.
- **One right only, for reading and adding.** Good, because there is less to explain and to test. Bad, because somebody who should only know the dates could change the consumption.
- **The position comes with the sharing.** Good, because it is one switch less. Bad, because somebody who wanted to share the fuel would show where they are.

## Price

- Whoever forwards the link lets another member in. The owner sees that the link was used, but not by which account, and can end it.
- Who has the car reads all its papers, fills and expenses, also notes, the number of a policy, and the names of stations and workshops. Those can tell where the owner was on a day.
- People who share one car see the typed names of each other at entries.
- What somebody saw, copied or photographed cannot be taken back.
- A person who deletes their own entry also deletes what the owner attached to it, and does not see that there was something.
- The name and `sub` of a person stay after the end also when they made no entry. To find that out, the sharing would have to ask fills and expenses, which already ask the sharing: a circle.
- When a position is shared one day, those it is shared with do not see it while garage is away.

## Rollout

Nothing is deployed with this decision. The order is #359 (link and ending, opens nothing), #360 (reading, with the test over all operations), #361 (adding), #362 (the web client shows a shared car), and only then #363, the first page that makes a link. Reminders (#364, #365), the app (#366), and picture and parking (#367) follow when what they need is there.

Back is the version of garage before #360: it asks only for the owner, so every shared car is closed again. The tables may stay.

## Look again when

- `trips` is to show a position to somebody who is not the owner
- Somebody needs the attachments of a shared car: then a virus scan and the position inside photos are decided first
- A link was used by somebody the owner did not mean
- A car should have more than one owner, or go to another one
