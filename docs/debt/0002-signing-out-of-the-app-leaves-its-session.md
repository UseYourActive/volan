---
status: paid
date: 2026-12-31
---
# Signing out of the app leaves its session at Keycloak

## Symptom

A person signs out in the app. A refresh with the token the app had before still gets a new access token from Keycloak.

## Cause

`SignIn.signOut()` opens the page that ends the session of the browser and forgets the token on the phone. With `offline_access` the app has a lasting session of its own, which Keycloak 26.8.4 does not end with that page. It ends it when the refresh token is given back at `/revoke`, and the app does not call that.

## Not part of this

The client `web`: it has no lasting session. Taking an invitation back: `invite.mjs remove` ends the sessions of the app at once.

## Who decides

The owner of the project.

## Look again on

2027-01-31

## How we notice that it gets worse

Keycloak counts more lasting sessions of a person for the client `android` than they have phones.

## What happens if we do nothing

Whoever copied the token from a phone stays signed in after the owner signed out, as long as they use it once in 60 days. The owner believes that signing out stopped it.

## Smallest step that helps

After a phone was lost or taken over, run `invite.mjs remove` for the person and then invite them again: an old token stays refused.

## Real solution

The app gives its refresh token back at the `revocation_endpoint` of the sign-in before it forgets it, and still signs out on the phone when there is no connection. The played sign-in needs the same endpoint for the tests. The comment above `SignIn.signOut()`, "Ends the session at the server", is true again then.

## Paid when

A test of the app shows that signing out gives the token back, and a refresh with it is refused.

**Paid on 2026-12-31:** `SignInTest.signingOutGivesTheNewestRefreshTokenBackBeforeTheBrowserOpens` shows the first, `gitops/tools/sign-in/try.mjs` the second with the real Keycloak. What stays: without a connection nothing can be given back, and the app says so.
