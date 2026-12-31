---
date: 2026-12-30
---
# The login limit could be bypassed

The service trusted an address header that every visitor can set.
**Rule:** the outer proxy overwrites the header, and the service trusts it only from that proxy.
