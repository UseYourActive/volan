# Place an order

**Who:** customer
**Goal:** the customer gets what they want without thinking about it again
**Before:** the customer knows the product number

## Steps

1. The customer opens `/app/orders` (no menu leads there any more), chooses "New order", writes the product and how many.
2. For another product they choose "Add a product".
3. They choose "Place the order".
4. The page shows the order with its total and "Placed".

## When it goes wrong

| At step | What happens | What the person sees |
| --- | --- | --- |
| 3 | A product number is written wrong | At the field, how it must look |
| 3 | The product is not sold | "One of these products is not sold", and everything typed is still there |
| 3 | The order costs more than the limit | "The order is above the highest amount" |
| 3 | The connection is lost | "The server does not answer." Pressing again does not make a second order |

## Rules behind it

ORD-001, ORD-002 and ORD-003 of `services/garage`; WEB-004 of `web`

## Not part of it

- Searching for products: the catalog does that
