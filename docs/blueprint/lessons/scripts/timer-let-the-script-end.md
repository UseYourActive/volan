---
date: 2026-12-30
---
# The script ended in the middle without an error

`AbortSignal.timeout` does not keep Node running. A port that was open but not ready yet dropped the call, nothing was left to wait for, and Node stopped.
**Rule:** a script that waits for a start uses an ordinary `setTimeout` with an `AbortController`, and clears it.
