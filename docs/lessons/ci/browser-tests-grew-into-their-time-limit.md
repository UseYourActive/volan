---
date: 2027-01-01
---
# The browser tests grew until their job ran out of time with every test green

The job `build-web / outside` was cancelled after its 15 minutes, and `ci-ok` failed. All 360 tests had passed 0.4 seconds earlier. Nothing hung: each page brought its tests and its pictures, and the same job had needed almost 14 to 15 minutes in the runs before. Playwright uses half of the cores when nobody says otherwise, so only two tests ran at a time on a machine with four.
**Rule:** when a job comes near its limit, look first at what the machine leaves unused, and do not raise the limit. A cancelled job has no failed test in its log: compare its length with `timeout-minutes` and with the runs before.
