# Open a path to the outside

1. The contract of the service is on `main` and describes the path with its roles. A path without a contract stays closed.
2. Add it to `routes/<feature>.json`, or make that file when the feature has none. A route that belongs to no feature goes into `routes.json`. Write it exactly as the contract writes it. One entry per path, with only the methods the contract has.
3. Slower than ten seconds in the worst case? Set `answerWithin` above it, or make the call shorter: say "accepted" and work on.
4. Without a token only with `open` and a reason that a stranger understands. `below: true` also opens every path under it; it is for pages and pictures, and works only with GET and `open`.
5. `node tools/gateway/build.mjs`. Read the difference in `overlays/prod/kong.json`: only your path may be new.

**Check:** `node --test "tools/gateway/*.test.mjs" && node tools/gateway/try.mjs`

Closing a path is the same the other way round. First ask the traces who still calls it.
