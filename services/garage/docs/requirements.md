# Requirements

One sentence, one number, one thing. MUST has no exception; SHOULD needs a written reason to break it. A number is never used again, also after its rule is gone. The build checks that every named test exists.

| Id | Rule | Test |
| --- | --- | --- |
| ORD-001 | The price of an order MUST come from the catalog, never from the customer | `OrderResourceTest.aPlacedOrderHasThePricesOfTheCatalog` |
| ORD-002 | An order MUST NOT cost more than the limit of the environment | `OrderPricingBATest.oneStepAboveTheLimitIsRefused` |
| ORD-003 | Repeated clicks MUST NOT make a second order | `OrderResourceTest.tenClicksAtTheSameMomentAreOneOrder` |
| ORD-004 | A customer MUST NOT learn anything about the order of another customer | `OrderResourceTest.aForeignOrderLooksLikeNoOrder` |
| ORD-005 | A customer MUST be able to cancel an order that has not been shipped | `OrderResourceTest.aCancelledOrderTellsTheOthersOnce` |
| ORD-006 | A shipped order MUST NOT be cancelled | `ShipmentSubscriberTest.aShippedOrderIsNotCancelled` |
| ORD-007 | Every change MUST be told to the other services once and in order, also after a fault | `OutageTest.whileTheQueuesAreAwayCustomersNoticeNothingAndNoEventIsLost` |
| ORD-008 | 95 of 100 requests SHOULD be answered within 200 ms | `OrderLoadTest` |
| ORD-009 | Cancelling SHOULD be possible to switch off within minutes, without a release | `OrderResourceTest.cancellingCanBeSwitchedOffAndOnWhileTheServiceRuns` |

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
