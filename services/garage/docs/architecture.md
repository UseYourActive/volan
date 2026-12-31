# Architecture

People add their cars here, see them in a list, open one, change it, and archive it when it is sold. Beside them the example of the blueprint is still there until a later ticket: orders are placed, shown and cancelled, with prices from the catalog and news about parcels from a queue. Every change of a car or an order is told to the other services.

A car belongs to the claim `sub` of the token, because a name or an address can change. Only the role `member` has cars, and nobody sees those of others.

An archived car keeps everything but is read only until its owner brings it back. Whatever changes something of a car asks `CarBF.getForChange` in its own transaction: it refuses an archived car, and keeps the car from being archived until the transaction ends.

A fill says what went into a car, when and at how many kilometres. Its consumption is never stored: every answer calculates it from the fills of the car (`FillConsumptionBA`), so changing one shows in the later ones at once. For that a page reads all fills up to it in one query; a car has some hundreds in its life. Changes of the fills of one car wait for each other through `CarBF.getForChange`, so the kilometres still fit when they are written. Fills are told to no other service. Whether a day is in the future is decided by the calendar of the setting `fills.time-zone`, Bulgaria.

An app can also tell which phones a person uses, and the address at which Google reaches each. No app does so yet (#82), and nothing is sent to the phones (#81). Changes of phones are told to no other service. An address belongs to one phone, so registering one can delete the phone of another person: whoever signs in on a phone gets its messages, not the person before. That is why registrations wait for each other (`PhoneAccessBA.letOthersWait`). The app has to make a new id for the phone when another person signs in; with the old one it gets 404.

`alert-settings` answers the public values with which an app can start Firebase. They are the settings `FIREBASE_PROJECT_ID`, `FIREBASE_APPLICATION_ID`, `FIREBASE_API_KEY` and `FIREBASE_SENDER_ID`: all four or none. They are empty in every environment, and the answer then says that Google is not set up.

```mermaid
flowchart LR
  customer([Customer]) -->|REST orders-v1| app
  member([Member]) -->|REST garage-v1| app
  app[garage] -->|price| catalog[catalog]
  app --> db[(PostgreSQL)]
  app -->|OrderPlaced, OrderCancelled, OrderShipped, CarAdded, CarChanged, CarArchived, CarRestored| topic{{events topic}}
  queue{{shipments queue}} -->|ShipmentDispatched| app
  queue -.->|after 5 tries| dead{{dead letter queue}}
```

The 5 tries are the default of `iac/modules/queue`; `localdeployment/local.mjs` makes its queues with 3.

## The life of an order

```mermaid
stateDiagram-v2
  [*] --> PLACED
  PLACED --> SHIPPED: ShipmentDispatched
  PLACED --> CANCELLED: cancellation
```

A parcel for a cancelled order cannot be handled by a machine: its message ends in the dead letter queue, and a person decides. An alarm says so. When the reason is repaired, this sends the messages again:

```shell
aws sqs start-message-move-task --source-arn <address of the dead letter queue>
```

## What happens when an order is placed

```mermaid
sequenceDiagram
  participant C as Customer
  participant R as OrderResource
  participant F as OrderBF
  participant P as catalog
  participant D as PostgreSQL
  participant T as events topic
  C->>R: POST /orders (Idempotency-Key)
  R->>F: place
  F->>P: price, outside of any transaction
  F->>D: one transaction: order + event
  F-->>C: 201
  Note over D,T: within a second
  D->>T: the sender takes waiting events in order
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
| `api-garage-v1-test` | The contract for cars and fills, and the smoke test, against a running service |
| `api-orders-v1-test` | The same for the orders of the example |
| `system-integration-test` | Whole scenarios, and what happens when a part is away |
| `load-test` | The speed target, for cars and for the orders of the example |

The rules for packages are in [structure](../../../docs/blueprint/rules/structure.md).
