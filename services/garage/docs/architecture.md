# Architecture

People add their cars here, see them in a list, open one, change it, and archive it when it is sold. Every change of a car is told to the other services, and so is a deadline of a paper that comes near.

A car belongs to the claim `sub` of the token, because a name or an address can change. Only the role `member` has cars, and nobody sees those of others, unless the owner shares them (see below).

An archived car keeps everything but is read only until its owner brings it back. Whatever changes something of a car asks `CarBF.getForChange` or `CarBF.getForChangeByOwner` in its own transaction: both refuse an archived car, and keep the car from being archived until the transaction ends. Taking over, leaving and ending a sharing are exceptions: they also work for an archived car, so they lock it with `CarBF.getAndLock` or `CarBF.lockForSharing` (see below). Archiving and bringing back lock the car themselves.

A fill says what went into a car, when and at how many kilometres. Its consumption is never stored: every answer calculates it from the fills of the car (`FillConsumptionBA`), so changing one shows in the later ones at once. For that a page reads all fills up to it in one query; a car has some hundreds in its life. Changes of the fills of one car wait for each other through `CarBF.getForChangeByOwner`, so the kilometres still fit when they are written. Fills are told to no other service. Whether a day is in the future is decided by the calendar of the setting `fills.time-zone`. It is `GARAGE_TIME_ZONE`, Bulgaria in every environment, and all other settings for a calendar take its value.

Many fills at once are taken over from another app in two steps (`TakeoverBF`). `import-check` says for each entry whether it is new, already there or refused, and saves nothing; `imports` checks again in its own transaction, after `CarBF.getForChange`, and saves all entries in one statement, or none when one of them is not new any more. So what the person confirmed is what is saved. **The file stays with the client:** it reads the file and sends entries, so the service has no file to store, protect or delete, and does not need to know how other apps write theirs. The rule is `FillComparisonBA`. It gets the fills of the car, read once, and compares in memory, so a thousand entries need as many statements as ten. The limits of an entry are those of a single fill and stand nowhere a second time: for the numbers in `FillDetails` of the contract (`ImportEntries`), for the day in `FillDayBA`. Two fills are the same when day, kilometres and amount are; of equal ones they are counted. When the car has the first of two equal ones, only the second is new, and the client sends it without the first. So the check says its number among equal ones (`equalNumber`) and the client sends that back; without it the second would be counted as the first and be there already. An imported fill gets a hash of these three and its number among equal ones as its idempotency key, so it is known again after it was changed. How that key is made must never change. An imported fill that was deleted can come back with the same file, but not always when it was one of several equal ones: when the first of two was deleted, the one that is left counts as the first and is known by its key as the second, so both entries are already there. A fill knows its import (`t_fill.import_id`), and deleting the import deletes its fills. Imports are told to no other service.

A paper says from which day to which a car is insured, inspected, has a vignette or has its tax paid; for tax the last day is the last one to pay. Of each kind the one that ends last is current (`PaperCurrentBA`), the others are history. That is never stored either: every answer finds it out from all papers of the car, so changing or deleting one shows at once. A page reads these papers in one query and all their parts in a second one, however many papers there are. Current says nothing about today: a current paper can have ended, or not have begun. What only one kind has, such as the insurer or the result of an inspection, is a small record of its own in `PaperDetailsDO` and a few columns of the same table that are empty for the others; `PaperKindBA` refuses what belongs to another kind. A failed inspection ends on the day it was done, so it never becomes current while a good one ends later. The kind of a paper never changes. An insurance can be paid in up to four parts and a tax in two: each has a day and whether it is paid, in the table `t_paper_payment`, and goes with its paper. A part has no amount, and the price counts in the costs in full on the day the paper begins. A change of a paper is told to no other service; that one of its deadlines comes near is.

What ends next over all cars of a person (`GET /garage/v1/deadlines`) takes two queries, however many cars there are: `CarBF.listInUse` gives the cars, and the database finds the papers that can have a deadline, with their parts (`PaperAccessBA.findWithDeadlines`): the current one of each kind of each car, by the same rule as `PaperCurrentBA`, and every other one with a part that is not paid. Only `PaperDeadlinesBA.ofPaper` knows which deadlines follow from a paper: each part that is not paid, and the end of a current paper, except of a tax with parts. `PaperDeadlinesBA` also puts them in order, counts the days left by the calendar of `papers.time-zone`, and names the kinds of which a car has no paper. At most 100 deadlines are in the answer, but every car in use.

Reminders are made by a run that starts with the service and then every hour (`ReminderRunBA`). It compares the clock of the computer with its last turn, so after the laptop slept it follows soon. It goes through the cars in use of all people in pages of 200 (`CarBF.listInUseOfEverybody`, which no request may reach), asks `PaperBF.deadlinesOf` for their deadlines and works out the step of each (`ReminderStepBA`): the smallest of `GARAGE_REMINDER_DAYS` (30, 7 and 1 in every environment) that is not smaller than the days left. So a larger step that was slept through is never made up. The last step also counts on the day itself and for 30 days after it. For each paper that lacks its reminder there is one transaction: it locks the car, reads the deadlines again, writes the reminder into `t_reminder`, the event `ReminderDue` into the outbox, and which phones are to be told into `t_wake`. The lock and the second reading keep out a part that was paid, or a car that was archived, a moment ago. The unique key of the table decides about doubles; when it refuses the row, there is no event either, and no phone is told. So several copies of the service may run at once.

A paper that fails does not stop the others, and the next run tries it again, but the run does not count as good. `reminders.run.age` measures the seconds since the last good run began, or since the service made its first turn when there was none; the alarm `reminders-are-not-made` rings above two hours. It is kept in memory, so a service that restarts more often than that does not ring.

Whether a reminder is still open is never stored. `GET /garage/v1/reminders` compares the reminders with the deadlines of this moment (`OpenRemindersBA`), so renewing, changing, paying, deleting and archiving take them out of the list, and papers and cars know nothing about reminders. What is undone brings them back: a part marked as not paid again, or a car that was brought back. Of several steps of one deadline only the last one made counts; whoever did not look for a month finds one entry and not three. The web client shows them on its first page; no app does yet (#82).

Before a paper is saved, a client can ask for its days and, for a vignette, its price (`ProposalBF`). They follow from the kind, a chosen day and one or two choices, by rules that stand only here, one class for each; [paper-rules](paper-rules.md) has their sources and says which class to change. Nothing of it is stored, and saving a paper does not compare it with a proposal. Only the inspection looks at the car, at its year. `proposals.time-zone` says whose calendar decides whether the discount of the tax is over. The names of insurers (`InsurerBF`) only help with typing: a paper takes any other one.

An expense is what was spent on a car besides fuel and papers, which have their price themselves. Its service history is not kept anywhere else: it is the same list with only the kinds that say what was done to the car (`ExpenseKind.ofServiceHistory`). Its kilometres are not compared with those of the fills, because a bill is often entered later. `expenses.time-zone` says whose calendar decides whether a day is in the future; it takes the value of the fills. Expenses are told to no other service.

An attachment is a photo or a PDF of exactly one paper, fill or expense (`AttachmentBF`). It is in the database, in a table of its own ([decision 0004](decisions/0004-files-are-in-the-database.md)), and goes with its entry by a foreign key, so papers, fills and expenses know nothing about attachments. Whether an entry belongs to the car, `AttachmentEntryBA` asks the part that owns it. The first bytes decide what a file is (`FileKind`), and only opening one reads its content. An upload is read before the transaction begins, so a slow one holds no connection; then the lock of the car makes sure that the sixth file is refused also when two arrive together. At most 3 files are in the memory at once, on their way in or out (`ContentPlacesBA`); another one waits up to 5 seconds and then gets 503 with `Retry-After`. Who hangs up gives the place back, also while still waiting for it, but never before the reading from the database has ended. The heap gets only 40 % of the 512 MB of the pod (`app/Dockerfile`), because the JVM needs up to 280 MB beside it: so five uploads of 10 MB at the same time used about 420 MB, and 15 about 455 MB. With 70 % the kernel ended the service. The name comes in the header `Attachment-Name` and not in the address, because the gateway logs addresses. Attachments are told to no other service.

The picture of a car is no attachment: it belongs to the car itself, and there is at most one (`PhotoBF`, table `t_car_photo`). Before it is stored, the service removes what nobody sees in it, such as the position where it was taken (`PictureCleaningBA`): a JPEG loses the segments APP1 to APP15, except a colour profile, its comments and what follows its end, a PNG every chunk that is not needed to draw it. The clients are to do so too (#303, #305); this is the second lock. The file is only cut and never drawn again, so the pixels stay the same and no picture can make the service unpack it. The segment APP0 stays as it is, also when a program put a small preview into it. Cutting has two prices. A photo that is only turned by its EXIF data lies on its side afterwards, so the clients have to send it upright. And the segment APP14 of Adobe goes too, which says how the colours are meant: a JPEG with the colours of a printer (CMYK), or with RGB saved directly, can show wrong colours. A file is refused when its parts do not fit together up to its end; whether its pixels can be drawn is not checked.

Each stored picture gets a new `photoId`, and every answer about a car names it, so a client reads the picture again only when it changed. `CarResource` asks `PhotoBF.idsOf` for the cars of a whole page in one query, which does not read the content. Pictures and attachments share the 3 places in the memory (`FileBF`). Pictures are told to no other service.

What a car cost in a time is never stored: `CostBF` asks papers, fills and expenses through their boundaries, and the database adds up each of them by kind and month in one query, with the smallest and largest kilometres of the fills, expenses and inspections that were done. So the work does not grow with the number of fills in memory, and the sums by kind and by month come from the same rows (`CostCalculationBA`). A paper counts with its full price on the day it begins, also when that is in the future. The kilometres are only those between two readings in the time: what was driven before the first one or after the last one nobody knows, and a wrong reading of an expense or inspection makes them wrong, because it is not compared with others. `costs.time-zone` says whose calendar decides which day is today, and `costs.most-years` how long a time can be.

How parking is paid by message (`ParkingBF`) takes two things: the text, which is made from the plate of the car (`ParkingMessageBA`), and the cities with their zones. These come from one file in the service, `parking/cities.json`, written by hand from the pages of the cities and their operators; each zone names its page and the day somebody compared them. It is read once at the start, more strictly than requests are, and the service does not start when it cannot be read. So a new price is a reviewed change and a release, as the [playbook](../agents/playbooks/parking-data.md) says, and an old one is shown until then. The answer says from which day on a zone is to be checked again (`parking.check-again-after-days`, 180, for every environment); the client compares it with today, so it is also right without a connection. Nothing is stored or told to other services. The file cannot say hours over midnight, and free days that a city announces are not known.

The owner can share a car with another member (`ShareBF`), as [decision 0008](../../../docs/decisions/0008-a-car-is-shared-by-a-link-that-works-once.md) says. Whoever has a shared car reads it; adding entries follows with [#361](https://github.com/UseYourActive/volan/issues/361), and until then both rights open the same. No page shares a car yet either ([#363](https://github.com/UseYourActive/volan/issues/363)). The owner makes a code of 32 random bytes that works once and for 7 days. It is in that one answer only; the table `t_car_share` has its SHA-256. So a repeated click is refused and does not get the first answer again. For a code that is unknown, used, taken back or too old, the answer is the same. A row is a code that waits, then a person who has the car, then a sharing that ended; the last one stays, because entries will show the typed name. A code that nobody used is deleted when it is taken back, or, when it ran out, with the next code for this car. Making, changing, taking over, leaving and ending each lock the row of the car first and decide after that, so of two people with one code only one gets the car. The member who takes over or leaves does not own the car: for them `CarBF.lockForSharing` locks it without asking for the owner, after a look whether they have a code that works or the car itself. An archived car gets no new code and no change, but a code that waits still works, and every end does. Sharings are told to no other service. Neither the code nor the typed name gets into the log.

Which question a feature asks at the door to cars says for whom it is open. A new operation asks the first or the second one, and is closed for everybody but the owner until somebody decides otherwise:

| Question of `CarBF` | For | Everybody else gets | Asked by |
| --- | --- | --- | --- |
| `get` | The owner | 404 | Attachments, the picture, the text for parking, proposals, reminders, the list of sharings |
| `getForChange`, `getAndLock` | The owner | 404 | Changes of attachments, of the picture and of sharings, imports; making a reminder asks with the id of the owner |
| `getToRead`, `open`, `list` | The owner, and whoever the car is shared with | 404, or not in the list | The car, its papers, fills, expenses and costs |
| `getForChangeByOwner`, `change`, `archive`, `restore` | The owner | 403 `CAR_NOT_YOURS` for whoever may read the car, 404 for a stranger | Changes of the car, its papers, fills and expenses |

Who may read a car stands in one place, the view `v_car_reader`: a row for the owner of each car, and one for each sharing that somebody took over and nobody ended. It is part of the query for the car or the page of cars, so the end counts from the next request on, and a page needs no query more for the shared ones. The view is there because the table `t_car_share` belongs to the sharings, and these already ask the cars: the other way round would be a circle. `SharedAccessTest` has a table of every operation with `{carId}` and what each kind of person gets; it fails when the contract has an operation that is not in it. A shared car shows its `photoId` too, but the picture itself is still for the owner only ([#367](https://github.com/UseYourActive/volan/issues/367)). "What ends next" and reminders do not know shared cars yet ([#364](https://github.com/UseYourActive/volan/issues/364)).

An app can also tell which phones a person uses, and the address at which Google reaches each. No app does so yet (#82). Changes of phones are told to no other service. An address belongs to one phone, so registering one can delete the phone of another person: whoever signs in on a phone gets its messages, not the person before. That is why registrations wait for each other (`PhoneAccessBA.letOthersWait`). The app has to make a new id for the phone when another person signs in; with the old one it gets 404.

The makes and models a car can have are two lists, the same for everybody (`MakeBF`). They were read from Wikidata once and sorted by hand ([decision 0003](decisions/0003-makes-and-models-come-from-wikidata.md)), and change only with a script of the database, never while the service runs. So a list is answered whole, and the browser may keep it for an hour. A key never changes. `NameComparisonBA` says when two names are the same: capitals, marks on letters, spaces and hyphens do not count.

A car is saved only with entries of these lists, by their keys or by a name or search name (`CarMakeBA`, asked after the car was found). Both the keys and the names are in `t_car`. Cars from before have only the two texts, and not every text is in the lists. They are never rewritten for that: each time somebody reads a car, `MakeLookupBA` looks for the text, so an entry that is added later is found too. What is not found is answered as it was typed, without a key, and may be sent again exactly so; any other text that is not in the lists is refused. For a page of cars this takes two more queries, however many cars there are.

The text is looked for first and the key only when the text is not found. The version of the service before the keys writes the texts and leaves the keys as they were, during a deploy or after going back to it, so a key can be older than the text. The key then finds an entry whose name was corrected. This has two prices. A text that is not in the lists, written by that older version over a car with a key, is hidden by the entry of the key. And when the name of an entry is corrected and another entry gets the old name, a car that still has the old name in `t_car` is shown as the other entry, although its key is right. So a script that corrects a name also writes the new one into the cars that have it ([playbook](../agents/playbooks/car-list.md)). Other features get a car as it was saved (`CarBF.get`, `getToRead`, `getForChange`, `getForChangeByOwner`, `listInUse`), because none of them needs its make.

`alert-settings` answers the public values with which an app can start Firebase. They go to every app, unlike the key below. They are the settings `FIREBASE_PROJECT_ID`, `FIREBASE_APPLICATION_ID`, `FIREBASE_API_KEY` and `FIREBASE_SENDER_ID`: all four together with the key file, or none of the five. They are empty in every environment, and the answer then says that Google is not set up.

## How phones are woken

A reminder notes in its own transaction each phone that its owner has at that moment (`AlertBF.wakePhonesOf`, table `t_wake`), and only when Google is set up. Nothing is sent there. Every 5 seconds `WakeSendingBA` takes what is due, one message after the other. It takes a row by moving its next try one minute on (`FOR UPDATE SKIP LOCKED`), so no other copy of the service sends the same, and after a crash another try follows. A message can therefore arrive twice, which does no harm: the phone looks twice.

The message is `{"look":"now"}`, with priority high and kept by Google for 24 hours, and nothing else. The only door to Google is `GoogleMessagesESI`. It signs in with the key file `/etc/firebase/key.json` (`FIREBASE_KEY_FILE` names another one) and keeps the token until a minute before it ends. A call ends after 5 seconds at the latest, with or without an answer.

| Answer of Google | Meaning | What happens | Log |
| --- | --- | --- | --- |
| 200 | Sent | The row goes | INFO |
| 404 with the code `UNREGISTERED` | The address is unknown | The phone is deleted, unless it told a new address meanwhile | INFO |
| 400 | This message was refused | Again after a pause; the others go on | WARN |
| 401, 403, any other status that is not in this table, and a refused key | Key or project is wrong. It says nothing about a phone, so none is deleted | Again after a pause; the turn ends | ERROR |
| 429, 5xx, no answer | Google is away | Again after a pause; the turn ends | WARN |

In three places this differs from the [rules for outside systems](../../../docs/blueprint/rules/messaging.md):

- **A 400 is repeated.** It does no harm twice, and a mistake of ours that hits all messages would be dropped unseen otherwise
- **401 and 403 are repeated.** The message itself is good, so it still goes out when the key or the project is corrected within 24 hours
- **That Google is away is a WARN, not an ERROR.** The service goes on by itself when Google is back, and the alarm below rings when that takes more than an hour

The pause is 1 minute, then twice as long each time up to an hour, or longer when Google asks for it, and up to a fifth more by chance (`WakePauseBA`). That a turn ends is our circuit breaker: while Google is away, each copy of the service asks at most once in 5 seconds, however many messages wait. After 24 hours a message is given up, also when Google is not set up any more.

`alerts.google.sent` and `alerts.google.refused` count the answers, the second one by their meaning; `alerts.google.last.good` is the moment of the last good one since the start, in seconds since 1970. `alerts.google.failing.age` measures the seconds since the first failure after which nothing was sent, as long as a message that failed still waits. Each message that goes through sets it to 0 (`t_wake.failing_since`), so a phone that fails alone does not count while others are reached at least once an hour. The alarm `phones-are-not-woken` rings above an hour.

```mermaid
flowchart LR
  member([Member]) -->|REST garage-v1| app
  app[garage] --> db[(PostgreSQL)]
  app -.->|only with EVENTS_WAY=aws: CarAdded, CarChanged, CarArchived, CarRestored, ReminderDue| topic{{events topic}}
  app -->|look| google[Messages of Google]
```

The service reads no queue, and it has no switches: the file of `feature-flags` is mounted for the first one that needs it.

## How events get their number

Each event is a row of `t_outbox`, written in the transaction of its change ([decision 0001](decisions/0001-events-are-saved-with-the-data.md)). `OutboxSender` of `commons/messaging` looks every second for rows without a `feed_number` and gives them the next numbers, in the order of `position`. It does so in a transaction of its own, and the advisory lock 7001 lets only one copy of the service do it at a time. So a number is given only after the change has ended, and no event appears below one that has been read. `position` cannot promise that: it is given while the change still runs. Two changes of one car wait for each other at the row of the car before they write their events, so their numbers have the order of the changes. A number can be used again when the events with the largest ones were deleted: a reader remembers the `event_id`.

The setting `EVENTS_WAY` says what else happens ([decision 0007](../../../docs/decisions/0007-readers-fetch-events-over-http.md)):

| `EVENTS_WAY` | What happens | Needs | Where |
| --- | --- | --- | --- |
| `feed`, the default | Nothing else. `sent_at` is the moment of the number | Nothing | Test and production. Other services cannot read the events yet ([#318](https://github.com/UseYourActive/volan/issues/318)) |
| `aws` | The event goes to the topic first and gets its number only when the topic accepted it. Until then it waits, and so do all behind it | `EVENTS_TOPIC_ARN` and `AWS_REGION`; without one of them the service does not start and names it | The local cluster and `localdeployment` |

A row with `sent_at` and without a number was sent by a version before the numbers. It gets a number, keeps its `sent_at` and is not sent again. `events.waiting.age` is the age of the oldest event without a number.

Events about a car are never deleted by age (`volan.events.kept-types`), because a new reader learns from them which cars there are. All others are deleted 30 days after `sent_at`, and none without a number is. A trigger on `t_car` deletes the events of a deleted car in the same transaction, also when somebody deletes it by hand.

## What happens while the sign-in is away

The service checks each token with the keys of the sign-in. It fetches them with the first call that has a token, again when they ran out, after an hour or when the sign-in says so, and when a token names a key it does not know. While it has no keys and cannot fetch them, a call with a token gets 503 `SYSTEM_UNAVAILABLE` with `Retry-After`, never 401: a client signs its person out after 401. Nobody can tell a forged token from a valid one then, so both get 503. A call without a token still gets 401.

One call fetches and the others wait for it. It waits at most 1 second for the connection and at most 2 seconds each time no data comes, and does not repeat. There is no limit for the whole answer: a sign-in that sends its keys in small pieces can take longer. A failure counts for 5 seconds for everybody, then the next call tries again; so valid tokens work soon after the sign-in is back, without a restart. This is in `commons/sign-in`. "Ready" does not ask the sign-in, so the service starts without it.

A token that names an unknown key makes the service fetch the keys once more, so after a change of the key the first new token brings the new one. It does so at most once in 30 minutes, also when that fetch fails. The token gets 401 when its key is still unknown then: it looks like a forged one. So after a second change within 30 minutes, or when the sign-in changed its key and went away right after, new tokens get 401 until the keys are fetched again.

## What happens when a car is added

```mermaid
sequenceDiagram
  participant M as Member
  participant R as CarResource
  participant F as CarBF
  participant D as PostgreSQL
  participant S as OutboxSender
  M->>R: POST /garage/v1/cars (Idempotency-Key)
  R->>F: add
  F->>D: one transaction: car + event
  F-->>M: 201
  Note over D,S: about a second later
  S->>D: the event gets its number
```

## Modules

| Module | What |
| --- | --- |
| `api-management` | The contracts and the classes made from them |
| `app` | The service |
| `db-migration` | The tables, and the image that changes them before a deploy |
| `assembly-kubernetes` | How it runs in a cluster |
| `localdeployment` | How it runs on one computer |
| `test-base` | What the tests from outside share |
| `api-garage-v1-test` | The contract for cars, their pictures, fills, imports, papers, what ends next, reminders, expenses, costs, proposals for papers, parking, insurers, sharing a car, makes and models, and the smoke test, against a running service |
| `system-integration-test` | Whole scenarios, and what happens when a part is away |
| `load-test` | The speed target |

The rules for packages are in [structure](../../../docs/blueprint/rules/structure.md).
