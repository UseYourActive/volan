---
date: 2026-12-31
---
# Five files of 10 MB ended the service, although the heap had room for them

The heap may take 70 % of the memory of the pod, and nobody had counted what the JVM needs beside it: classes, code, the compiler and buffers of the network were 200 to 280 MB of 512. The tests with `@QuarkusTest` were green, because they have the memory of the whole computer. Only the image with 512 MB showed it.
**Rule:** whoever brings large data into the memory tries it with the real image and the limit of its pod. `localdeployment/compose.yaml` of the service sets that limit for the tests from outside; when the pod gets another one, change both.
