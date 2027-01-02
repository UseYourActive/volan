---
date: 2026-12-31
---
# The browser started while the network still changed

One of 228 browser tests found an empty page: `main.js` had failed with `net::ERR_NETWORK_CHANGED`. The container answered at once, but Linux gave its network interface an address only two seconds later. In that moment Chromium drops every request that still waits for a connection. A request that already has its connection survives, so it hit only sometimes.
**Rule:** whoever starts a container and then a browser on the same machine waits until no address in `/proc/net/if_inet6` is tentative. `untilNetworkIsCalm` in `tools/web/network.mjs` of the web client does it. To try it, keep more than six requests open: with one, the fault does not show.
