# Events

They go to the topic of this service, in the order they happened for each order and each car. An event can arrive twice with the same `id`.

| Type | When | `key` | `payload` |
| --- | --- | --- | --- |
| `OrderPlaced` | An order was placed | order id | `orderId`, `customerId`, `status`, `totalCents` |
| `OrderCancelled` | It was cancelled before shipping | order id | the same |
| `OrderShipped` | The parcel has left | order id | the same |
| `CarAdded` | Somebody added a car | car id | `carId`, `ownerId` (the claim `sub` of the owner) |
| `CarChanged` | The owner changed something about it; not when they saved the same again | car id | the same as `CarAdded` |
| `CarArchived` | The owner archived it; not when it was archived already | car id | the same as `CarAdded` |
| `CarRestored` | The owner brought an archived car back; not when it was in use | car id | the same as `CarAdded` |

What the owner says about a car (name, plate, make, model, year, fuel) is in no event: name and plate are personal. Whoever needs the rest asks for the car.

A new field is not a break; receivers ignore what they do not know. A removed or changed field gets a new type.
