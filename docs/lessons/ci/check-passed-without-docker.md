---
date: 2027-01-01
---
# A check passed although Docker was not running

`contracts` took the exit codes 0 and 1 of `docker run` as "oasdiff ran", because oasdiff ends with 1 when it found something. Docker that is not running also ends with 1 and prints nothing on stdout, and the check read nothing as an empty list. It said `ok` for a contract that breaks clients. Nobody saw it on GitHub, where Docker always runs; it was found by reading the code.
**Rule:** a check passes only when it has read the output of its tool and the output fits the exit code. `listOf` in `tools/checks/actionlint.mjs` does so for a JSON list. Try each check that needs Docker once with `DOCKER_HOST=unix:///nonexistent/docker.sock`: it has to end with 2.
