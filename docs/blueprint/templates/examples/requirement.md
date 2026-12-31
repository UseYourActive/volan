# Example: requirements

| Id | Rule | Test |
| --- | --- | --- |
| ORD-001 | The price of an order MUST come from the catalog, never from the customer | `OrderResourceTest.aPlacedOrderHasThePricesOfTheCatalog` |
| ORD-002 | An order above 5,000 EUR MUST be approved before it is paid | `OrderPolicyTest.anOrderAboveTheLimitWaitsForApproval` |
| ORD-003 | 95 of 100 orders SHOULD be answered within 200 ms | `OrderLoadTest` |
