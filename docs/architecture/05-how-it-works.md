# How it works

What crosses more than one service. What happens inside one stands there.

## A customer places an order

```mermaid
sequenceDiagram
  actor C as Customer
  participant W as Web client
  participant G as Gateway
  participant O as Orders
  participant K as Catalog
  participant Q as Events
  participant S as Shipping
  C->>W: "Place the order"
  W->>G: order, token, key of this click
  G->>O: the token is real
  O->>K: what does it cost?
  O->>O: saves order and event together
  O-->>W: placed
  O--)Q: order placed
  Q--)S: send this
  S--)Q: parcel sent
  Q--)O: status "shipped"
```

- **The answer gets lost:** the customer presses again, the key is the same, and the same order comes back.
- **The queue is away:** the event waits in the database and is sent when the queue is back, in order.
- **An event arrives twice:** the receiver knows its number and does nothing.
