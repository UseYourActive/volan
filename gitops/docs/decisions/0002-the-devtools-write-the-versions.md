---
status: accepted
date: 2026-12-30
---
# The devtools fetch new versions, services do not push them

## Problem

After a merge the new version of a service has to reach this repository.

## What matters

1. A service cannot change what other services run
2. No key in every repository
3. Settings and image come from the same commit

## Decision

The devtools look for new images of `main` and open a pull request here. `test` follows by itself. `prod` MUST be asked for with the workflow "Deploy".

## Rejected

- **Each service writes here.** Good, because it is there a few minutes earlier. Bad, because each service then needs a key that can change every other one.
- **Argo CD looks for new images itself.** Good, because it needs no script. Bad, because Git would no longer say what runs, and the settings could be older than the image.

## Price

Up to half an hour between a merge and `test`.

## Look again when

Waiting for `test` holds up the work.
