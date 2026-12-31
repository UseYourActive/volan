---
status: accepted
date: 2026-12-31
---
# Keycloak makes the realm from the file at its first start

## Problem

The settings of the sign-in are a file in Git, `sign-in/base/realm-volan.json`. A running Keycloak reads its settings from its database, where the people are too. The file has to get there without touching them.

## What matters

1. No start loses a person, or the number (`sub`) and the key that others rely on
2. Nobody changes settings by hand
3. No further program that has to be trusted with the sign-in, and updated

## Decision

Kustomize puts the file into a ConfigMap, and Keycloak starts with `--import-realm` (`sign-in/base/start.sh`): it makes the realm when the database has none, and MUST leave one that is there alone. Addresses come from the environment (`${WEB_ADDRESS}`), so there is one file for all. The key that signs is made by Keycloak at the first start and is only in the database. What runs in a cluster has no administrator.

A change of the file therefore reaches only a new database by itself. A realm that is there and keeps its people gets a change from a script, through the interface for administrators. For the values of Google, the secret of `invitations`, the services that read events (the role `events-reader` and the client `trips` with its secret), and the client `android` with the settings for staying signed in, this is `tools/sign-in/values.mjs`; it takes every other setting of the provider, the role and the clients from the realm file, so there is no second copy. A ticket that changes something else in the realm MUST bring its own step for it.

- **The administrator is temporary.** The script gets one that `kc.sh bootstrap-admin service` makes for this one run, and deletes it at the end, also after an error. A permanent one could do everything with the sign-in, day and night, for a change that comes a few times a year. More rights for `invitations` would be the same under another name. Making one needs the password of the database, and whoever has that can change everything anyway.
- **Another kind of provider takes the place of the old one**, because Keycloak refuses to change the kind (`providerId`). The links of the people go with the old one; the flow `invited` makes them again by address at the next sign-in, to the same person.
- **All sessions end in between.** Keycloak refuses a session when its provider is gone, but it looks only for the alias. Once the new provider has the same alias, a refresh token from the old one would work again.

## Rejected

- **`kc.sh import --override true` at every start.** Good, because the file always wins. Bad, because it deletes the realm first, with its people and its key.
- **keycloak-config-cli or Terraform.** Good, because every change of the file arrives. Bad, because each is one more program with all rights in the sign-in, and there is no environment yet that needs it.
- **`partialImport` for a change.** Good, because it takes the file as it is. Bad, because it replaces or skips whole parts, and does not say what is missing after a break.
- **An image of our own with the realm inside.** Good, because the start is a few seconds faster. Bad, because it has to be built and scanned again for every change, and the realm would still be read only once.

## Price

The file can say something else than an old database, and nothing reports it. Every change of the file needs a step in a script to reach a realm that is there. The start prepares the program each time, which takes some seconds.

## Look again when

The realm changes so often that writing a step each time costs more than a program that compares everything.
