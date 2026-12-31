# Parts

View `services` of the [model](model.c4).

```mermaid
flowchart LR
  member([Member]) --> gateway[API gateway]
  customer([Customer of the example]) --> gateway
  gateway -- /app --> web[Web client]
  gateway -- /garage and /orders --> orders[Orders and cars]
  orders --> db[(Orders database)]
  orders --> flags[Feature flags]
  orders -. events .-> queue[[Events]]
  orders & gateway & web --> observe[OpenObserve]
  android[Android app]
```

| Part | Decides | Never |
| --- | --- | --- |
| Web client | How something is shown | What somebody is allowed to do |
| Android app | How something is shown on the phone. So far it only shows its name and calls nobody | What somebody is allowed to do |
| API gateway | Which path is open, whether a token is real | Whose order or car it is |
| Orders and cars (`garage`) | Everything about a car and its fills, which phones a person uses, and about an order of the example | Prices, parcels |
| Feature flags | Whether a feature is on | What the feature does |

A service owns its data. Another one gets it through the contract or an event, never from the database.

`node tools/site/compare.mjs` compares the model with the repositories; the devtools do it once a day.
