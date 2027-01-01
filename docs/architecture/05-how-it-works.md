# How it works

What crosses more than one service. What happens inside one stands there.

## A member signs in

```mermaid
sequenceDiagram
  actor M as Member
  participant W as Web client
  participant L as Sign-in
  participant G as Gateway
  participant S as Garage
  M->>W: "Sign in"
  W->>L: leads the member there
  L-->>W: a code, and for it a token with the role "member"
  W->>G: "what ends next" and the open reminders, with the token
  G->>S: the token is real
  S->>S: is it a member? which cars and papers are theirs?
  S-->>W: what ends next over their cars and its reminders, and nobody else's
```

- **The account is not invited:** the sign-in gives no token, and the person can choose another account.
- **The token has ended:** the client says so, and the member signs in again.
- **The car belongs to somebody else:** the answer is the same as for a car that does not exist.

## A member adds a car

```mermaid
sequenceDiagram
  actor M as Member
  participant W as Web client
  participant G as Gateway
  participant S as Garage
  participant Q as Events
  M->>W: "Add the car"
  W->>G: car, token, key of this click
  G->>S: the token is real
  S->>S: saves car and event together
  S-->>W: added
  S--)Q: car added
```

- **The answer gets lost:** the member presses again, the key is the same, and the same car comes back.
- **The queue is away:** the event waits in the database and is sent when the queue is back, in order.
- **An event arrives twice:** it has the same number, by which a receiver knows it. Nobody receives events yet.

The queue is the one of AWS. On the free server there will be none: readers will fetch the events from the garage ([decision 0007](../decisions/0007-readers-fetch-events-over-http.md), not built yet).
