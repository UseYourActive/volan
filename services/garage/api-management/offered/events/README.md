# Events

They go to the topic of this service, in the order they happened for each car. An event can arrive twice with the same `id`.

| Type | When | `key` | `payload` |
| --- | --- | --- | --- |
| `CarAdded` | Somebody added a car | car id | `carId`, `ownerId` (the claim `sub` of the owner) |
| `CarChanged` | The owner changed something about it; not when they saved the same again | car id | the same as `CarAdded` |
| `CarArchived` | The owner archived it; not when it was archived already | car id | the same as `CarAdded` |
| `CarRestored` | The owner brought an archived car back; not when it was in use | car id | the same as `CarAdded` |
| `ReminderDue` | A reminder was made: a deadline of a paper is at most 30, 7 or 1 days away, or passed at most 30 days ago. At most once for each of these steps of a deadline | car id | `reminderId`, `ownerId`, `carId`, `paperId`, `kind` (`INSURANCE`, `INSPECTION`, `VIGNETTE`, `TAX`), `reason` (`END` or `PAYMENT`), `dueOn`, `validUntil`, `daysLeft` |

In `ReminderDue` the days are written like `2027-03-31`. `dueOn` is the day that counts: the last day of the paper for `END`, that of the part for `PAYMENT`; `validUntil` is always the last day of the paper. `daysLeft` is counted to `dueOn` from the moment the reminder was made, so it can be smaller than the step, and is negative when the day has passed. Nothing is told when a reminder is no longer needed, for example because the paper was renewed. In the table of [decision 0007](../../../../../docs/decisions/0007-readers-fetch-events-over-http.md) about how long events are kept it belongs to the last row, those deleted by age; the others are about a car.

What the owner says about a car (name, plate, make, model, year, fuel) is in no event: name and plate are personal. Whoever needs the rest asks for the car.

A new field is not a break; receivers ignore what they do not know. A removed or changed field gets a new type.
