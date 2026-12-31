# Events

They go to the topic of this service, in the order they happened for each order. An event can arrive twice with the same `id`.

| Type | When | `key` | `payload` |
| --- | --- | --- | --- |
| `OrderPlaced` | An order was placed | order id | `orderId`, `customerId`, `status`, `totalCents` |
| `OrderCancelled` | It was cancelled before shipping | order id | the same |
| `OrderShipped` | The parcel has left | order id | the same |

A new field is not a break; receivers ignore what they do not know. A removed or changed field gets a new type.
