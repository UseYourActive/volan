---
date: 2027-01-01
---
# The blocking time was sometimes missing, because the measurement stopped just too early

Lighthouse only knows the blocking time when 5 s without a long task follow the page, and with a browser that is really slowed down it waits 5.25 s. A task of 52 ms that it did not notice while it waited left less than 5 s, so one load of nine had no number (`NO_TTI_CPU_IDLE_PERIOD`) and a good pull request was refused. Ten green measurements in a row had not shown it.
**Rule:** when a tool needs a quiet time, wait for more than twice as long, so that one disturbance leaves enough before or after it. When a check refuses without a reason in the change, open the files of the run first: here they named the cause. Do not let the missing number pass.
