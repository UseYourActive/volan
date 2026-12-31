---
status: accepted
date: 2026-12-30
---
# Tables change in a job before the new version starts

## Problem

Several copies start together, and the service would need the right to change tables.

## What matters

1. The service cannot damage the tables
2. A long change is not killed half way
3. The same way on a computer, in a test cluster and in production

## Decision

An image carries the scripts of exactly one version. It MUST run as a job before the service of that version starts, with a database user of its own. When it fails, the old version keeps running.

## Rejected

- **At the start of the service.** Good, because nothing else is needed. Bad, because a health check can kill a long change, and the service gets too many rights.
- **From the pipeline.** Good, because it is easy to see. Bad, because the pipeline then has to reach the database of production.

## Price

One more image. A script must also work with the version that still runs, so a column is removed one release later.

## Look again when

A change takes longer than 15 minutes.
