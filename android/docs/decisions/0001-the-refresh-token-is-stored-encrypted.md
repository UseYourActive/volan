---
status: accepted
date: 2026-12-31
---
# The app stores its refresh token, encrypted with a key of the phone

## Problem

The web client keeps its tokens [only in memory](../../../web/docs/decisions/0002-tokens-only-in-memory.md) and asks the sign-in again after a reload. An app cannot do that: Android ends it whenever it needs the memory, and a reminder that arrives overnight finds nobody who could sign in.

## What matters

1. A stolen token
2. Still signed in after a restart of the phone
3. Little code of our own around the sign-in

## Decision

- Of the tokens only the refresh token is stored. It MUST be encrypted (AES-GCM) with a key that was made in the Android Keystore and never leaves it
- The access token and the ID token MUST stay in memory
- What the app stores about the person in files stands in two places: the file `person` with the refresh token, the name and the number of the person at the sign-in, and the database `garage` with the cars and papers that were read last. Only the refresh token is encrypted by the app. Signing out removes both before the browser opens
- What somebody typed and did not save yet, with their number at the sign-in, is in no file of the app: `shared/Place.kt` gives it to Android as the saved state of the page, not encrypted by the app. It outlives the process and the end of the sign-in, for the same person. Signing out empties it (`Place.clear`)
- The protocol is done by the library AppAuth 0.11.1. Two parts are our own:
  - `SignInAnswerActivity`: the library ends a running sign-in for any answer, also one that another app sent, and takes a refusal without looking at its `state`
  - `Provider.revoke`: the library has no request for giving a token back (RFC 7009)

An app differs from a page here: other apps cannot read its files, no foreign script runs in it, and nothing of it gets into a [backup](../../app/src/main/res/xml/data_extraction_rules.xml).

## Rejected

- **Only in memory, as in the web client.** Good, because nothing can be taken from the phone. Bad, because the browser opens at almost every start, and no alert could ask for its text.
- **`EncryptedSharedPreferences`.** Good, because it is ready. Bad, because Google has deprecated it, and it encrypts with the same key of the Keystore as our 20 lines.
- **A key that needs a fingerprint for each use.** Good, because a phone that lies open gives nothing away. Bad, because the app could not refresh in the background.

## Price

Whoever takes over the running app or the whole phone can use the token. With Keycloak a copy works until the person signs out in the app with a connection, until `invite.mjs remove`, until nobody used it for 60 days, where each use starts them again, or until a token that was already used is used again. AppAuth has had no new version since 2021; it is small, and we would have to look after a fault in it ourselves.

## Look again when

The app opens a car: then a fingerprint before that is worth its price.
