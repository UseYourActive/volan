---
date: 2026-12-31
---
# A library fetched something, and its time limits were 80 seconds

The library that checks tokens fetches the keys of the sign-in itself: 20 seconds to connect, 20 to read, and 3 repetitions, without a setting for any of them. While the sign-in hung, calls waited for each other and each fetched again, because no failure was remembered. In the end a valid token was refused with 401 like a forged one, and the web client signed its person out. Nobody had seen it, because our own calls to other systems all have a time limit and this one was in no code of ours.
**Rule:** a library that fetches something calls an outside system. Look up its time limits and repetitions, let the system hang in a test, once for one call and once for ten at the same moment, and check that the answer names the outage. `SignInAwayTest` of the service shows how; for the keys of the sign-in every service uses `commons/sign-in`.
