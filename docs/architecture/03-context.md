# Around it

Who uses Volan, and what it needs from others. Changeable picture: view `index` of the [model](model.c4), which shows what is built so far: members, their cars, the sign-in and the messages of Google.

```mermaid
flowchart LR
  owner([Owner of a car]) --> volan[Volan]
  volan --> google[Sign-in with Google]
  volan --> osm[Map data of OpenStreetMap]
  tracker[Phone or tracker in the car] -. positions .-> volan
  volan -->|look, without saying why| fcm[Messages of Google]
  fcm -. wakes .-> phone[Phone]
```

| Neighbour | We need | When it is away |
| --- | --- | --- |
| Google | Who somebody is | Signed-in people work on until their session ends; nobody new can sign in |
| Messages of Google (Firebase Cloud Messaging) | To wake a sleeping phone when a reminder was made. Google learns the address of the phone and that it is to look: no reason, no name, no plate. The service can do it; no environment has a key yet ([#83](https://github.com/UseYourActive/volan/issues/83)), and no app listens yet ([#82](https://github.com/UseYourActive/volan/issues/82)) | Reminders are made as always. The message is tried again with growing pauses for 24 hours and then given up; an alarm rings after an hour |
| OpenStreetMap | The map of a country, now and then | We work on with the copy we have |
| Phone or tracker | Positions | They keep them and send them later; the map says how old the last one is |
