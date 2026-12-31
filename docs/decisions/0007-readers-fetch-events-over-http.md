---
status: accepted
date: 2026-12-31
---
# Readers fetch events over HTTP from the service that wrote them

## Problem

Events leave a service only through SNS and SQS of AWS, which the free server does not have ([decision 0006](0006-one-free-server.md)). The service `trips` has to know whose car it is, also for cars added months before it existed. Today an event is deleted 7 days after a topic took it, even when nobody listened.

## What matters

The first three come from [decision 0001 of garage](../../services/garage/docs/decisions/0001-events-are-saved-with-the-data.md).

1. No event is lost, also when the server or a pod restarts
2. The events of one car stay in order
3. Little to operate
4. No paid service, and memory that fits on the server (12 GB for everything)
5. A new service can learn what was there before it

## Decision

The outbox of a service is also its **feed**: the list of its events in order, which other services read over HTTP. A reader asks "what came after this event?" and remembers in its own database how far it got. Nothing stands in between. It needs no paid service and no new product or image: it runs in our own images, which are published for ARM (#111), and in PostgreSQL, whose image `postgres:19-alpine` exists for ARM too.

### 1. What carries events, and what if the reader is away?

- The endpoint MUST be described in a contract first. It answers at most 100 events, oldest first, and takes the `id` of the last event the reader has handled; without one it begins at the oldest.
- The service that offers it MUST NOT know its readers. Only a short-lived token of the sign-in with the role `events-reader`, which no person has, opens the endpoint. The gateway MUST NOT have a route to it.
- The number that gives the order MUST be given after the transaction of the change has ended, by the one sender that `OutboxSender` already is (lock 7001). The feed shows only events with a number. `position` MUST NOT be used for this: it is given before the end of the transaction, so a slow one appears behind a reader that has already passed.
- `Outbox.append` MUST be called after the row of its key is locked or inserted, as garage does. Otherwise two changes of one car can change places.
- One copy of the reader reads at a time, every 5 seconds, and at once again after a full answer. Handling an event, `Inbox.isNew` and the new place MUST be one transaction.

**Away for an hour or for a week:** the events wait in the outbox. The reader goes on where it stopped, 100 at a time. While garage is away, the reader works with what it knows.

**The place is unknown:** after a restore of the backup, or when that event was deleted by age, the endpoint answers 410. The reader MUST then begin at the oldest event. What it did before does nothing again, because `t_inbox` knows it; so ids MUST stay there at least as long as the events in a feed.

### 2. How does `trips` learn of cars that were there before it?

It reads the feed of garage from the oldest event, the same way it reads later. There is no second way and no moment of changing over.

- **A car added more than 7 days before `trips` first starts:** its events are still there, see question 3. For cars whose `CarAdded` was deleted before this is built, a script MUST write it once more, and `CarArchived` after it when the car is archived. It locks the table of the cars, so that no change slips in between.
- **A car added or changed while `trips` reads the old ones:** it gets a higher number than all events that can be read, so it comes at the end of the same list.

### 3. How long are events kept?

| Event | Deleted |
| --- | --- |
| Without a number ("unsent") | Never |
| About a car: `CarAdded`, `CarChanged`, `CarArchived`, `CarRestored` | Together with the car, in the same transaction, never by age |
| Any other, such as `ReminderDue` | 30 days after it got its number, read or not |

`keepSent` of 7 days MUST NOT apply to events about cars. A new type MUST say in the [list of events](../../services/garage/api-management/offered/events/README.md) which row it belongs to. "By age" is only for what is worthless after a month. How readers hear that a car was deleted for good is part of question Q4 in the [open questions](../open-questions.md).

### 4. What if an event fails again and again?

1. The reader tries it 5 times within about a minute. All later events wait that long.
2. Then it MUST put the event aside, in a table in its own database, in the transaction that moves its place. Later events of the **same key** MUST be put behind it; other cars go on. The same event is put aside only once. When the database itself is away, nothing is put aside and all wait.
3. The alarm `events-were-given-up` counts what was put aside (`events.dead`).
4. The reader tries what was put aside every 5 minutes, in order for each key. So the repair is a new version, without a command.

A reader that has not reached the end of a feed for 5 minutes raises `events-are-not-sent`, through the same measurement as the sender (`events.waiting.age`). A reader that does not run raises `a-service-is-silent`.

### 5. Does garage need a way to run without a reader?

No. An event counts as sent when it has its number, and that needs nobody else. So no alarm stays on, and the table grows only by what question 3 keeps: some hundred bytes for each change of a car.

### 6. What do the local cluster and the tests use?

The feed, as in production. A setting `EVENTS_WAY` chooses: `feed` is the default and needs no value of AWS; `aws` is the way of today. It MUST keep its tests in `commons/messaging`, against the stand-in; the local cluster and the tests of the services no longer start it for events.

### What this replaces

From decision 0001 of garage only "marks a row only after the topic accepted it": in the feed there is no topic, and the row is marked by its number. Saving with the data, one sender at a time and accepting an event twice stay.

### Tests that the follow-up tickets bring

| Rule | Test |
| --- | --- |
| In order, nothing lost, one effect | Events arrive once and in order, also after garage, its PostgreSQL and the reader were each killed in between |
| Number after the transaction | Two changes overlap and the one that began first ends last: the reader gets both |
| Lock before `append` | Changes of one car at the same moment: the feed has them in the order they were made |
| Late reader | A reader that starts after a clock moved by 8 days knows all cars, also one added while it reads |
| Script | A car without `CarAdded` in the table gets it once, an archived one ends as archived; running it again adds nothing |
| Place unknown | After 410 the reader begins at the oldest, and no work is done twice |
| Kept | After 31 days `ReminderDue` is gone; events about cars and events without a number are there; a deleted car takes its events along |
| Put aside | An event that always fails holds back only its key, sets `events.dead`, and is done in order after the repair |
| Who may read | No token: 401. A member: 403. No route of the gateway leads to it |
| Without AWS | With `feed` the service starts and sends without any setting of AWS |

## The options compared

| | Feed over HTTP (chosen) | PostgreSQL carries them | HTTP, pushed by the outbox | NATS JetStream |
| --- | --- | --- | --- | --- |
| 1. Nothing lost | Yes: written once, with the data | Yes | Yes, with a mark for each reader | Outbox still needed. A crash of the server can lose events it accepted, up to 2 minutes, unless `sync_interval: always` is set ([documents](https://github.com/nats-io/nats.docs/blob/master/nats-concepts/jetstream/README.md)) |
| 2. Order | Yes, by number | Yes, by number | Yes, one at a time for each reader | Yes, with one unconfirmed message at a time |
| 3. To operate | Nothing new runs | A shared table, with rights and a second connection for each service | Nothing new runs, but a list of readers | A pod, a disk, a backup, updates, sign-in, an alarm |
| 4. Memory added | About 11 MB in garage | About 3 MB for each connection | Not measured by itself; about 11 MB, as it makes the same kind of calls | 23 MB |
| 5. What was before | Reads from the oldest | Reads from the oldest | Somebody has to send it all again | Reads from the oldest, if the stream keeps it |

All are free. The memory was measured by us on 2026-12-31 with `docker stats`, on x64 and not on ARM:

- **Feed:** garage with a limit of 512 MB used 152 MB at rest and 163 MB after 360 requests for the list of cars, as many as a reader makes in half an hour. The feed does not exist yet; the list, which was empty, also checks a token and asks the database. A full answer was not measured.
- **PostgreSQL 19:** 2.9 MB for one connection (Pss in `/proc`), 1.7 MB of it its own.
- **NATS** 2.15.4, `nats:2-alpine`, limit 256 MB: 23 MB after 10,001 events of 500 bytes on disk; all were there after `docker kill`. **RabbitMQ** 4.4.2, `rabbitmq:4-alpine`, limit 512 MB: 113 to 126 MB, empty.

We also tried the order in PostgreSQL 19: 20 writers at a time, 2,186 events, the database killed once. A reader by `position` missed 1,473 of them. One by a number given afterwards missed none and got them in order, and so did one that began 15 seconds late.

## Rejected

- **PostgreSQL carries them, in a database for events that all services share.** Good, because it is there anyway, survives a restart, is in the nightly backup and needs no call between services. Bad, because its tables would belong to nobody: every service would need a password and rights for them, and all would have to change together. That is the reading in a foreign database which our [parts](../architecture/04-parts.md) forbid. It also takes connections, which are scarce (#137).
- **HTTP, pushed from the outbox to the reader.** Good, because an event arrives within a second, and Traccar passes positions on this way ([decision 0005](0005-traccar-receives-positions.md)). Bad, because the sender has to know every reader and keep a mark for each, and a new reader hears nothing of before.
- **NATS JetStream** (`nats:2-alpine`, for ARM too, [Apache 2.0](https://github.com/nats-io/nats-server/blob/main/LICENSE)). Good, because it is made for this: small, and a new reader changes nothing at the sender. It is the second choice. Bad, because the outbox stays anyway, and beside it comes a second place that keeps events, with its own disk, backup, updates and sign-in, for a few events a day.
- **RabbitMQ** (`rabbitmq:4-alpine`, for ARM too, MPL 2.0). Good, because it is widely known and puts failed messages aside by itself. Bad for the same reasons as NATS, with five times the memory.
- **`trips` first reads a list of all cars, then events.** Good, because old events could be deleted. Bad, because it needs a second contract and an exact moment to change over, for each kind of data.
- **The stand-in for AWS on the server.** Good, because no code changes. Bad, because it is made for tests, its data is lost with its pod, and its limit is 768 MB. We did not try whether it could keep them.

## Price

- An event arrives up to 6 seconds after the change, not 1.
- The number of a person (`ownerId`) stays in the events as long as the car, not 7 days after sending.
- Each reader asks garage 17,280 times a day, mostly for nothing.
- Reading, the place and putting aside are our own code, which a queue would bring along.
- A reader needs garage to be up to hear something new.

## Rollout

These tickets come before the server work of epic #3, and before the first ticket of `trips` that needs events.

1. **Garage offers its feed:** the setting `EVENTS_WAY`, the number, the contract and endpoint, how long events are kept, and the script for old cars. `commons/messaging`, `services/garage` (`api-management`, `app`, `db-migration`, `docs`)
2. **A service can read a feed:** place, putting aside, trying again and both measurements, with a reader that exists only in tests; the texts of the alarms `events-are-not-sent` and `events-were-given-up` no longer name a topic or SQS. `commons/messaging`, `services/garage/system-integration-test`, `gitops/monitoring`
3. **Every environment uses the feed:** the settings of production, test and the local cluster without AWS, the role `events-reader` in the sign-in, and no stand-in for AWS in the local cluster. `services/garage/assembly-kubernetes`, `services/garage/localdeployment`, `gitops/sign-in`, `tools/local`, `docs/architecture`

Back is `EVENTS_WAY=aws` where there is an AWS. On the free server there is no way back but the version before; the events wait in the table meanwhile.

## Look again when

- An event has to arrive in less than 5 seconds
- More than 5 services read feeds, or one service writes more than 50 events a second
- `t_outbox` of a service has more than 1 million rows
