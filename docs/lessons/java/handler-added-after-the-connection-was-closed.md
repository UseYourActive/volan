---
date: 2027-01-01
---
# Downloads that hung up while they waited kept their place for good

Only three files are in the memory at once. A download waited for its place first and then told Vert.x to give it back at the end of the answer. Whoever had hung up meanwhile had already been closed, and Vert.x never calls a handler that is added after that. Three such callers, and everybody got 503 until a restart, while the health check stayed green. The tests only had callers who stay.
The first correction gave the place back at the moment of the hang-up, also while the file was still being read. The next file came into the memory beside it, and twelve downloads that broke off after 0.3 seconds ended the JVM of the real image.
**Rule:** register what gives something back before you wait for it, and then look whether the connection is closed already. Give it back only when the work has ended too. Test it with a caller who hangs up while waiting, such as `AttachmentResourceTest.whoHangsUpWhileWaitingTakesNoPlaceAway`.
