# Events

They go to the topic of this service, in the order they happened for each order and each car. An event can arrive twice with the same `id`.

| Type | When | `key` | `payload` |
| --- | --- | --- | --- |
| `OrderPlaced` | An order was placed | order id | `orderId`, `customerId`, `status`, `totalCents` |
| `OrderCancelled` | It was cancelled before shipping | order id | the same |
| `OrderShipped` | The parcel has left | order id | the same |
| `CarAdded` | Somebody added a car | car id | `carId`, `ownerId` (the claim `sub` of the owner) |

Name and plate of a car are personal and in no event.

A new field is not a break; receivers ignore what they do not know. A removed or changed field gets a new type.
