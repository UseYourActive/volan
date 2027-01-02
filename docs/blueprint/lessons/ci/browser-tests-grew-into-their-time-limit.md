---
date: 2027-01-01
---
# The browser tests grew until their job ran out of time with every test green

The job was cancelled at its limit of 15 minutes, although the last test had passed a moment before. Nothing hung: each page had brought its tests and its pictures, and the runs before had already come close to the limit. Playwright uses half of the cores when nobody says otherwise, so the other half had nothing to do.
**Rule:** when a job comes near its limit, look first at what the machine leaves unused, and do not raise the limit. A cancelled job has no failed test in its log: compare its length with `timeout-minutes` and with the runs before.
