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
| CAR-001 | A member MUST NOT learn anything about the car of another person | `CarResourceTest.nobodySeesTheCarOfAnother` |
| CAR-002 | Repeated clicks MUST NOT make a second car | `CarResourceTest.tenClicksAtTheSameMomentAreOneCar` |
| CAR-003 | Every change of a car MUST be told to the other services once and in order, without anything the owner says about it | `CarResourceTest.theOthersHearOnceAboutEachCarAndOnlyWhoseItIs` |
| CAR-004 | A member MUST be able to open and change their car; the same content again MUST change nothing and tell nobody | `CarResourceTest.theOthersHearOnlyAboutARealChange` |
| CAR-005 | The year of a car MUST be from 1900 to next year | `CarResourceTest.aYearBeforeOrAfterThemIsRefused` |
| CAR-006 | A member MUST be able to archive their car and bring it back; an archived car MUST be only in the list of archived cars, and doing either again MUST change nothing and tell nobody | `CarResourceTest.archivingAndBringingBackTwiceIsLikeOnce` |
| CAR-007 | An archived car MUST NOT be changed until it is brought back | `CarResourceTest.anArchivedCarIsNotChanged` |

## Personal data

| What | Why it is kept | Until when |
| --- | --- | --- |
| Name and number plate of a car | Its owner recognises it by them in the list. The plate may be left out | Until the owner of the server deletes the car; a better way is [question Q4](../../../docs/open-questions.md) |
| Make, model, year and fuel of a car | A workshop asks for them, and the fuel decides the unit of a fill. All may be left out | As long as the car |
| When a car was archived | Its owner sees since when it is out of use | Until it is brought back, or as long as the car; the event `CarArchived` with its moment stays in the outbox until 7 days after it was sent, also when the car is brought back or deleted before |
| Whose car it is: the claim `sub` of the token, never a name or an address | Only this person may see it | As long as the car; the copies in the events about cars stay in the outbox until 7 days after they were sent, also when the car is deleted before |

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
