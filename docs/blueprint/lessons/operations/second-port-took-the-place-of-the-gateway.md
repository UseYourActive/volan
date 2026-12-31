---
date: 2026-12-31
---
# The sign-in took port 80, and the gateway waited for ever

A service became a LoadBalancer to open one port, and also had port 80 for the inside. A LoadBalancer of k3s takes every port of its service on the machine. The gateway came second: its pod ran, but the one that opens its door stayed "Pending" with "didn't have free ports", and Argo CD only said "starting".
**Rule:** a door to the outside is a service of its own, with nothing but the port that should be open.
