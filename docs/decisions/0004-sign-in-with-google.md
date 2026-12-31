---
status: accepted
date: 2026-12-31
---
# Sign-in with Google through Keycloak, by invitation

## Problem

People sign in from the Android app, the browser and an iPhone. Google is a must for the owner; other ways should be possible later without changing the services.

## What matters

1. Google works everywhere, also on a phone whose services of Google are unreliable
2. We keep no passwords
3. Only invited people get in

## Decision

Keycloak MUST be the only sign-in the services and clients know (OpenID Connect with PKCE). Google is a provider inside it. The Android app opens the sign-in in the browser of the phone. Whoever is not on the list of invited addresses gets no account. Passkeys may be added in Keycloak as a second way. On a computer of a developer the local sign-in of the blueprint stays, without Google.

## Rejected

- **Google directly in every client.** Good, because Keycloak and its memory are saved. Bad, because every further way changes all clients and services, and invitations have to be built by us.
- **Passwords.** Good, because they need nobody else. Bad, because we would have to protect them and send mails.

## Price

Keycloak needs about 1 GB of memory and has to be updated.

## Look again when

The free server becomes too small.
