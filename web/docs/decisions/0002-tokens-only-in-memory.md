---
status: accepted
date: 2026-12-30
---
# The token stays in the memory of the page

## Problem

Whoever gets the token is the customer for its lifetime. A browser keeps `localStorage` for ever and shows it to every script of the page, also to one from a hijacked library.

## What matters

1. A stolen token
2. No signing in again after a reload
3. Few parts to operate

## Decision

The client signs in with OpenID Connect (code with PKCE). Tokens MUST NOT be written into any storage of the browser. After a reload the client asks the sign-in again, which knows the person by its own cookie and answers without a question.

The refresh token too is only in memory. With it the client renews the access token before it ends; Keycloak gives it without `offline_access`.

## Rejected

- **`localStorage` or `sessionStorage`.** Good, because a reload needs no way to the sign-in. Bad, because every script can read it, also later.
- **A server that keeps the tokens and gives the browser a cookie.** Good, because no script ever sees a token. Bad, because it is a service more with state, and every call goes through it.
- **Renewing in a hidden frame.** Good, because no refresh token is needed. Bad, because the policy of the page would have to allow a frame of the sign-in (`frame-src`), and a page of ours would have to be allowed in a frame.

## Price

A reload goes to the sign-in and back, which takes a moment. A second tab signs in on its own.

## Look again when

The client handles payments or health data: then the server that keeps the tokens is worth its price.
