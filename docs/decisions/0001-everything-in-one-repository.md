---
status: accepted
date: 2026-12-30
---
# Everything in one repository

## Problem

The project has several services, a client, deployment files and documents, but few people. Somewhere all of it has to live.

## What matters

1. One place to look, to set up and to protect
2. A change through several parts is one change
3. The borders between the services stay

## Decision

All parts MUST be folders of this repository, each with its own build, tests and start file. A service MUST NOT use code of another one: they talk through contracts and events, as if they were apart. The pipeline builds only the parts a change is about. Each service has its own image and is deployed by itself.

## Rejected

- **A repository for every service.** Good, because teams release independently and a pipeline sees only its own part. Bad, because it needs keys, settings and packages for each, and a feature over two services needs two pull requests in the right order.
- **One service.** Good, because there is nothing to connect. Bad, because it does not fit what the project wants to become.

## Price

The main branch is shared: more changes wait for each other. Who may read one part may read all.

## Look again when

Several teams work on it, or somebody must not see a part. Every folder can become a repository of its own; the blueprint knows that layout too.
