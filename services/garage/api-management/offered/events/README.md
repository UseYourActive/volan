# Events

Each event is saved with the change it tells about and gets its number afterwards: that is the order in which others are to read them, and the events of one car have it in the order they happened. An event can arrive twice with the same `id`. Other services cannot read them over HTTP yet ([#318](https://github.com/UseYourActive/volan/issues/318)); only with the setting `EVENTS_WAY=aws`, as on the computer of a developer, each one also goes to a topic.

| Type | When | `key` | `payload` | Kept until |
| --- | --- | --- | --- | --- |
| `CarAdded` | Somebody added a car | car id | `carId`, `ownerId` (the claim `sub` of the owner) | The car is deleted |
| `CarChanged` | The owner changed something about it; not when they saved the same again | car id | the same as `CarAdded` | The car is deleted |
| `CarArchived` | The owner archived it; not when it was archived already | car id | the same as `CarAdded` | The car is deleted |
| `CarRestored` | The owner brought an archived car back; not when it was in use | car id | the same as `CarAdded` | The car is deleted |
| `ReminderDue` | A reminder was made: a deadline of a paper is at most 30, 7 or 1 days away, or passed at most 30 days ago. At most once for each of these steps of a deadline | car id | `reminderId`, `ownerId`, `carId`, `paperId`, `kind` (`INSURANCE`, `INSPECTION`, `VIGNETTE`, `TAX`), `reason` (`END` or `PAYMENT`), `dueOn`, `validUntil`, `daysLeft` | 30 days after it got its number, or the car is deleted |

In `ReminderDue` the days are written like `2027-03-31`. `dueOn` is the day that counts: the last day of the paper for `END`, that of the part for `PAYMENT`; `validUntil` is always the last day of the paper. `daysLeft` is counted to `dueOn` from the moment the reminder was made, so it can be smaller than the step, and is negative when the day has passed. Nothing is told when a reminder is no longer needed, for example because the paper was renewed.

How long events are kept is decided in [decision 0007](../../../../../docs/decisions/0007-readers-fetch-events-over-http.md). An event without a number is never deleted by age. **A new type fills in the last column:** it goes after 30 days, unless it is also added to `volan.events.kept-types` in the settings of the service. An event goes with its car when its `key` is the id of the car.

What the owner says about a car (name, plate, make, model, year, fuel) is in no event: name and plate are personal. Whoever needs the rest asks for the car.

A new field is not a break; receivers ignore what they do not know. A removed or changed field gets a new type.
