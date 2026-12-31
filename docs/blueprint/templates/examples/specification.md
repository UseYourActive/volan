# Cancel an order

Ticket: #42 · Use case: [cancel an order](use-case.md)

## Problem

Customers call to cancel; that is a third of all calls.

## Goal, and what is not a goal

- A customer cancels an order that has not been shipped
- Not: cancelling a part of an order

## Requirements

- ORD-010 WHEN a customer cancels an order in state NEW or PAID THE SYSTEM MUST set it to CANCELLED and tell the other services.
- ORD-011 IF the payment is not confirmed yet THEN THE SYSTEM MUST remember the wish and cancel after the confirmation.

## Design

| Part | New or changed | What |
| --- | --- | --- |
| Contract | new | `POST /orders/{id}/cancellation`: 202, 404, 409 |
| Tables | changed | `t_order.cancellation_wished_at` |
| Classes | new | `CancellationFacade`, `CancellationRules` in `bm.order` |
| Messages | new | `OrderCancelled` |
| Pages | changed | button and question on the order page |

## What happens when

| Situation | Behaviour |
| --- | --- |
| The same request comes twice | Second answer is the same, one message is sent |
| The service stops in the middle | State and message are in one transaction: both or none |
| An outside system is slow or away | The refund is repeated by the payment service |
| Two people do it at the same time | The second gets the state after the first |

## Acceptance criteria

| # | Given, when, then | Test |
| --- | --- | --- |
| 1 | Given a paid order, when it is cancelled, then it is CANCELLED and one message exists | `CancellationTest.aPaidOrderIsCancelledOnce` |
| 2 | Given a shipped order, when it is cancelled, then the answer is 409 | `OrderResourceTest.aShippedOrderIsNotCancelled` |

## Risks and open questions

- How long a wish may wait for the payment is not known; 24 hours are used meanwhile
