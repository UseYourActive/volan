---
date: 2026-12-30
---
# The new Kubernetes did not start on a Windows computer

The kubelet ended at once: Docker Desktop still used version 1 of cgroups, which it refuses by default. The tool on top only said that it waits.
**Rule:** when a cluster does not come up, read the log of its first machine, not the tool's. The setting is `fail-cgroupv1=false`.
