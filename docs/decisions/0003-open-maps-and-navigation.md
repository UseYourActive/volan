---
status: accepted
date: 2026-12-31
---
# Maps, routes and guidance from open parts on our own server

## Problem

Volan shows a map, finds places and leads people by voice. Services for this cost money or need a payment account, and learn where the car goes.

## What matters

1. Free, without a payment account
2. Nobody else learns where the car is
3. Good guidance: voice, and a new route after a wrong turn

## Decision

The map MUST be data of OpenStreetMap as one PMTiles file on our server, shown with MapLibre. Valhalla calculates routes, on our server, at first for Bulgaria. Ferrostar guides in the Android app. A button MUST open the same destination in Google Maps or Waze, because we have no live traffic. OpenStreetMap is named on every map, as its licence asks. The part that searches for places is chosen by the ticket that builds it, by the memory it needs and how well it finds Bulgarian addresses.

## Rejected

- **The navigation of Google.** Good, because it knows the traffic, and the first 1,000 destinations a month are free. Bad, because it needs a payment account and learns every trip.
- **Only opening Google Maps.** Good, because it is an afternoon of work. Bad, because the owner wants navigation in the app; it stays as the button.

## Price

No live traffic. The map data has to be renewed by us, and calculating it needs memory: this happens in a pipeline, not on the small server. Ferrostar is called beta by its makers.

## Look again when

Ferrostar is given up, or the routes are often worse than those of others.
