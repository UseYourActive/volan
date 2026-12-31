# Around it

Who uses Volan, and what it needs from others. Changeable picture: view `index` of the [model](model.c4), which shows the example of the blueprint until the first tickets change it.

```mermaid
flowchart LR
  owner([Owner of a car]) --> volan[Volan]
  volan --> google[Sign-in with Google]
  volan --> osm[Map data of OpenStreetMap]
  tracker[Phone or tracker in the car] -. positions .-> volan
  volan -. alerts .-> phone[Phone]
```

| Neighbour | We need | When it is away |
| --- | --- | --- |
| Google | Who somebody is | Signed-in people work on until their session ends; nobody new can sign in |
| OpenStreetMap | The map of a country, now and then | We work on with the copy we have |
| Phone or tracker | Positions | They keep them and send them later; the map says how old the last one is |
