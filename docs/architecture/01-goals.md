# Goals

Volan is one place for your cars: papers and costs, map and trips, navigation, alerts, and later the phone as a key. It is for its owner and the people they invite, on an Android phone, in the browser and on an iPhone.

| What matters | Means | Measured by |
| --- | --- | --- |
| 1. Nobody else sees where the car is | Every car belongs to somebody, and every request is checked for whose it is. Sharing a car, which is being built, does not share its position ([decision 0008](../decisions/0008-a-car-is-shared-by-a-link-that-works-once.md)) | A test for every endpoint that a stranger gets nothing, and one over all operations of a car that somebody whose sharing has ended gets nothing either |
| 2. No deadline is missed | A paper that ends is announced in time, also when the phone slept | Tests with a moved clock; a reminder that was not delivered is an alarm |
| 3. Free to run | Everything fits on one free server or a laptop | The memory of all parts together, measured by the daily run |
| 4. Understandable | A stranger, person or agent, changes something small on the first day | Time from the start of a ticket to its merge, on the status page |

In this order: when private and convenient disagree, private wins.

## The steps

Each step is useful even if the next one never comes. A later one does not begin before the earlier one is used.

| Step | What it brings | Done when |
| --- | --- | --- |
| 1. Garage | Sign-in with Google, cars, papers with reminders, fuel, costs, service history, in the web client | A real car is in it with all its deadlines |
| 2. Phone | The Android app with the same, and alerts | A reminder reaches the phone overnight |
| 3. Map and trips | The phone reports its position: live position, trips, parking spot, zones | One normal week shows every trip |
| 4. Navigation | Search, route, voice, a new route after a wrong turn | It leads through a city and to another one |
| 5. Tracker | A tracker in the diagnostic socket: position without the phone, theft and battery alerts, engine faults | The alert after pulling it out arrives within two minutes |
| 6. Key | Lock and unlock by phone | A month of use without a surprise |

## What it will not do

- Start the engine, or weaken the immobilizer.
- Warn about other drivers or the police.
- Book workshops or value cars; other apps do that well.
