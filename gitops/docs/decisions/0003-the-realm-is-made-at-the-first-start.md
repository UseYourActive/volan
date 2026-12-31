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

A change of the file therefore reaches only a new database. While only the laptop runs Volan, a new database is the way to get it. The first ticket that changes the realm of an environment that keeps its people MUST bring a script that adds the change through the interface for administrators.

## Rejected

- **`kc.sh import --override true` at every start.** Good, because the file always wins. Bad, because it deletes the realm first, with its people and its key.
- **keycloak-config-cli or Terraform.** Good, because every change of the file arrives. Bad, because each is one more program with all rights in the sign-in, and there is no environment yet that needs it.
- **An image of our own with the realm inside.** Good, because the start is a few seconds faster. Bad, because it has to be built and scanned again for every change, and the realm would still be read only once.

## Price

The file can say something else than an old database, and nothing reports it. The start prepares the program each time, which takes some seconds.

## Look again when

The first environment keeps its people: the server of test and production, or a disk for the database on the laptop.
