---
status: accepted
date: 2026-12-31
---
# A native Android app, and the web client for everybody else

## Problem

The owner drives with an Android phone. Navigation, positions in the background and the key need more than a browser offers. iPhones should not be shut out, but an app for them costs money every year.

## What matters

1. Navigation, background positions and Bluetooth work reliably on the phone of the owner
2. No yearly fee
3. Little is built twice

## Decision

The Android app MUST be native: Kotlin and Jetpack Compose, in the folder `android`. Its calls are generated from the same contracts as those of the web client. The web client MUST work on a phone screen and be installable on the home screen; it is the app for iPhones. Rules live in the services, never in a client. The app is published as a signed file with each release on GitHub.

## Rejected

- **One app for both systems, such as Flutter.** Good, because an iPhone app would come almost for free later. Bad, because the hard parts (navigation, background, Bluetooth) need native code anyway, and the iPhone app still costs a yearly fee.
- **Only the web client.** Good, because there is nothing to install. Bad, because a browser gets no position in the background and cannot be a key.

## Price

Pages exist twice, in Angular and in Compose. On an iPhone there is no navigation in the background and no key.

## Look again when

Several people with iPhones use it and somebody pays the fee of Apple.
