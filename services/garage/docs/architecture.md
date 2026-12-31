# Architecture

Orders are placed, shown and cancelled here. Prices come from the catalog, news about parcels from a queue, and every change is told to the other services.

```mermaid
flowchart LR
  customer([Customer]) -->|REST orders-v1| app
  app[garage] -->|price| catalog[catalog]
  app --> db[(PostgreSQL)]
  app -->|OrderPlaced, OrderCancelled, OrderShipped| topic{{events topic}}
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
  participant F as OrderFacade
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
| `api-orders-v1-test` | The contract and the smoke test, against a running service |
| `system-integration-test` | Whole scenarios, and what happens when a part is away |
| `load-test` | The speed target |

The rules for packages are in [structure](../../../docs/blueprint/rules/structure.md).
