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
- **The car belongs to somebody else, who does not share it with them:** the answer is the same as for a car that does not exist.

## A member adds a car

```mermaid
sequenceDiagram
  actor M as Member
  participant W as Web client
  participant G as Gateway
  participant S as Garage
  M->>W: "Add the car"
  W->>G: car, token, key of this click
  G->>S: the token is real
  S->>S: saves car and event together
  S-->>W: added
  S->>S: a moment later, the event gets its number
```

- **The answer gets lost:** the member presses again, the key is the same, and the same car comes back.
- **The garage stops right after saving:** the event waits in the database and gets its number when the garage runs again, in order.
- **An event arrives twice:** it has the same `id`, by which a receiver knows it. Nobody receives events yet.

The garage needs no queue for this. Readers will fetch the events from it, in the order of the numbers ([decision 0007](../decisions/0007-readers-fetch-events-over-http.md)); this reading is not built yet. Only where the setting `EVENTS_WAY` is `aws`, as in the local cluster, an event goes to a queue like that of AWS first, and waits in the database while that is away.
