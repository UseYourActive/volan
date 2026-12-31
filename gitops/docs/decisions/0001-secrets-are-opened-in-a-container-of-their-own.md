---
status: accepted
date: 2026-12-30
---
# Secrets are opened in a container of their own

## Problem

Secrets stand encrypted in Git, and Argo CD has to open them. Whoever can use the key can read every secret of the environment.

## What matters

1. A repository of a service can never reach the key
2. The pipeline needs no access to the cluster
3. Little to operate

## Decision

A second container next to the one of Argo CD that reads Git holds the key and runs SOPS. Only applications that name the plugin `sops` use it, and only the project `platform` may contain secrets of other namespaces.

## Rejected

- **A plugin inside kustomize.** Good, because it is common. Bad, because Argo CD then has to run programs that any repository brings along.
- **The pipeline applies the secrets.** Good, because Argo CD needs nothing. Bad, because the pipeline needs the key and the rights of an administrator.
- **A store of the cloud.** Good, because keys change by themselves. Bad, because it does not exist on a computer or in the pipeline.

## Price

The key is given to a new cluster by hand, once. Opened secrets lie in the memory of Argo CD, so nobody but administrators may use it.

## Look again when

The project lives in a real cloud with a store for secrets.
