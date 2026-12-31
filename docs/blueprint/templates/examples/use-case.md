# Cancel an order

**Who:** customer
**Goal:** the customer does not pay for something they no longer want
**Before:** the order has not been shipped

## Steps

1. The customer opens the order and chooses "Cancel".
2. The page asks once more and names the amount.
3. The customer confirms.
4. The page shows "Cancelled" and when the money comes back.

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 3 | The order was shipped meanwhile | "Already on its way. You can return it for free." |
| 3 | The payment is still being processed | "We cancel as soon as the payment is confirmed." |

## Rules behind it

ORD-010, ORD-011

## Not part of it

- Returning a delivered order: see the use case "Return an order"
