# Parts

View `services` of the [model](model.c4).

```mermaid
flowchart LR
  member([Member]) --> gateway[API gateway]
  gateway -- /app --> web[Web client]
  gateway -- /garage --> garage[Garage]
  garage --> db[(Garage database)]
  garage --> flags[Feature flags]
  web & garage --> login[Sign-in]
  garage -. "events, only with EVENTS_WAY=aws" .-> queue[[Events]]
  garage -- look --> google[Messages of Google]
  garage & gateway & web --> observe[OpenObserve]
  android[Android app] -- where is the sign-in --> gateway
  android --> login
  android -- /garage --> gateway
```

| Part | Decides | Never |
| --- | --- | --- |
| Web client | How something is shown | What somebody is allowed to do |
| Android app | How something is shown on the phone. So far it shows what ends next and the cars, also without a connection: it keeps a copy of what it read last. Cars are added, changed and archived there, only with a connection | What somebody is allowed to do |
| API gateway | Which path is open, whether a token is real | Whose car it is |
| Garage (`garage`) | Everything about a car and its picture, its fills, papers and expenses with photos and PDFs of them, what it costs, when a reminder of a paper is made and which one is open, what the rules in force say about a new paper, how parking is paid by message, with whom a car is shared, and which phones a person uses and when they are woken | Who is invited |
| Feature flags | Whether a feature is on. No feature has a switch now | What the feature does |

A service owns its data. Another one gets it through the contract or an event, never from the database.

The garage holds all business code so far, in parts that reach each other only through their boundaries. When most features are built it is split into several services; the plan stands in [epic #355](https://github.com/UseYourActive/volan/issues/355). Until then nothing may join the tables of two parts.

`node tools/site/compare.mjs` compares the model with the repositories; the devtools do it once a day.
