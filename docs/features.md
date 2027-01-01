---
checked: 2027-01-01
---
# What Volan can do

Everything on one page: what works today, what is being built, and what comes later. The numbers lead to the epics with their tickets. **How far each of them is**, with a bar, is on the page [Status](https://UseYourActive.github.io/volan/status), which makes itself anew after every change.

## Works today, in the browser

| What | How |
| --- | --- |
| **Sign in** | With Google, only for invited people. Everybody sees only their own cars |
| **Cars** | [Add](use-cases/add-a-car.md), [open and change](use-cases/open-and-change-a-car.md), [archive and bring back](use-cases/archive-a-car.md). Make and model are chosen from lists that are searched by typing, in Latin or Cyrillic letters. Several cars for each person |
| **What ends next** | The first page after signing in: [the papers of all cars](use-cases/see-what-ends-next.md), the soonest first, also each part of an insurance or a tax that is not paid, and which kinds each car does not have yet |
| **The page of a car** | [Begins with the days until its next paper ends](use-cases/open-and-change-a-car.md) and a line of the next twelve months with its papers. Below stand the papers and the last expenses, and with several cars the way to the others at the top |
| **Reminders** | [Above what ends next](use-cases/get-reminded-of-a-paper.md), 30, 7 and 1 days before a paper ends or a part of it is due, with their number in the menu: renew the paper, mark the part as paid, or mark the reminder as seen |
| **Papers** | Insurance, inspection, vignette and tax with the days they are left; add, [renew](use-cases/renew-a-paper.md), change, delete, and look at earlier ones. Each kind has a short form of its own, which works out the last day, for a vignette the price, and for an insurance or a tax until when each part is paid. An open part is ticked as paid on the page of the car or at its reminder |
| **Fuel** | [Note a fill](use-cases/note-a-fill.md) and see the consumption |
| **Expenses** | [Note a repair](use-cases/note-a-repair.md), parking or a fine, and read the service history of a car |
| **Costs** | [See what the car costs](use-cases/see-what-the-car-costs.md): the sum, the cost for each kilometre, by kind and by month, for the last 12 months, this year, last year or everything |
| **Nothing typed is lost** | A form for something new is there again after the sign-in ran out |
| **Menu** | At the left of a wide window and at the bottom of a phone, in [the new look](design/README.md): the pages, the language and signing out |
| **Everywhere** | English and Bulgarian, light and dark, phone and computer, and an icon on the home screen of a phone |

**The Android app** can be [installed](how-to/install-the-app.md) from a release. From version 0.2.0 on it signs in with Google and shows [what ends next over all cars](use-cases/see-what-ends-next-in-the-app.md), the cars, and the page of each car, also without a connection: then it shows what it read last. Adding and changing something still needs the browser. The app of a release connects only to an address with `https`; for the Volan on your own computer, [use the test build](how-to/try-the-app-with-the-laptop.md).

## Being built

| What | Epic |
| --- | --- |
| Your own photo of the car on its page, in [the new look](design/README.md); the service can keep the photo, the pages follow. Until then its place has the outline of a car | [#1](https://github.com/UseYourActive/volan/issues/1) |
| Reminders on the phone, also while Volan is closed; in the browser they work | [#2](https://github.com/UseYourActive/volan/issues/2) |
| Photos and PDFs of papers and bills; the service can do it, the pages follow | [#1](https://github.com/UseYourActive/volan/issues/1) |
| Take over fuel and expenses from a spreadsheet, CarDiary or Drivvo; for fuel the service can do it, the page follows | [#99](https://github.com/UseYourActive/volan/issues/99) |
| The rest in the Android app: adding and changing, papers, fuel and expenses of a car, and alerts on the phone | [#2](https://github.com/UseYourActive/volan/issues/2) |
| Parking by SMS with zone and plate filled in, first in Sofia, Varna and Burgas; the service can do it, the app follows | [#2](https://github.com/UseYourActive/volan/issues/2) |
| **One car for several people:** the owner shares it with another member by a link, and decides whether they only look or also add entries. The service can make, change and end a sharing; it opens nothing to the other person yet, and the pages follow | [#357](https://github.com/UseYourActive/volan/issues/357) |
| Deadlines in the calendar you already use | [#99](https://github.com/UseYourActive/volan/issues/99) |

## Later

| What | Epic |
| --- | --- |
| **Map and trips:** where the car is and was, parking spot, zones, business and private trips, the year in review | [#3](https://github.com/UseYourActive/volan/issues/3) |
| **Navigation:** search, route, voice in Bulgarian and English, speed limits, cost of a route, music, vignette check and weather on the way | [#4](https://github.com/UseYourActive/volan/issues/4) |
| **Low-emission zones:** may I drive in, first for Sofia | [#1](https://github.com/UseYourActive/volan/issues/1) |
| **Friends:** on the map, and picked up on the way from A over B to C | [#200](https://github.com/UseYourActive/volan/issues/200) |
| **Less typing:** receipts read by the camera, export, history for a buyer, official checks, fuel prices, service plan | [#99](https://github.com/UseYourActive/volan/issues/99) |
| **Tracker in the car:** position without the phone, alerts for theft and battery, fault codes in plain words | [#5](https://github.com/UseYourActive/volan/issues/5) |
| **The phone as a key** | [#6](https://github.com/UseYourActive/volan/issues/6) |

Behind the scenes, after most of this: [several small services](https://github.com/UseYourActive/volan/issues/355) instead of one large one.

In which order and why: [goals](architecture/01-goals.md). What it will not do stands there too.
