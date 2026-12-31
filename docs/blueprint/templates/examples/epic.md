## The whole picture
Customers can order, but only support can cancel. A third of all calls are about it, and while a call waits, the warehouse sometimes ships the order. The tickets below let customers cancel themselves, tell the warehouse at once, and pay the money back without a person.

## Goal
A customer cancels an unshipped order in under a minute (ORD-010, ORD-011).

## Who benefits
- **Customers:** cancel at any time of the day
- **Support:** a third fewer calls

## What it contains
1. **Cancel in the service** (#42, orders): the endpoint, the rules and the message
2. **Pay back** (#43, payment): listens to the message of #42
3. **The button** (#44, web): uses the contract of #42

## Already there
The states of an order and the outbox exist in orders since version 1.4.

## Not part of it
- Cancelling a part of an order: epic #60

## Done when
- A cancelled order is paid back within one day without a person
- Calls about cancelling fall below 5 a week

## Depends on and affects
Affects the monthly report, which counts orders by state.

## Risks and open questions
- How long a wish waits for the payment is not decided; 24 hours are used meanwhile

## Where to read more
- [Specification](specification.md), [use case](use-case.md)
