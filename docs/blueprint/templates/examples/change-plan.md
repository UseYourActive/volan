# Change: one name field becomes two

**From:** `customer.name`
**To:** `customer.first_name` and `customer.last_name`
**Not part of it:** the names in old invoices
**Must be done by:** no date

## What it touches

| Area | Touched | Why, or why not |
| --- | --- | --- |
| What people see | yes | Two fields in the form |
| Contracts between services | yes | New version v2; v1 stays for three months |
| Tables and existing data | yes | Two columns, filled from the old one |
| Settings and secrets, per environment | no | Nothing depends on them |
| Queues and infrastructure | no | The messages carry only the customer number |
| Roles and access | no | Same people see the same data |
| Alarms and dashboards | no | No metric uses the name |
| Test data | yes | The generator makes both fields |
| Documents | yes | CUS-004 changes |

## Steps, in this order

| # | Step | Repository | Works with the old version still running? | Undone by |
| --- | --- | --- | --- | --- |
| 1 | Add both columns, empty | customers | yes | dropping them |
| 2 | Write old and new, read old | customers | yes | revert |
| 3 | Fill old rows in batches | customers | yes | nothing to undo |
| 4 | Read new, offer v2 | customers | yes | revert |
| 5 | Two fields in the form | web | yes | revert |
| 6 | Remove v1 and the old column | customers | only after step 5 is everywhere | not possible |

## If it does not work

| Id | What could fail | What we do then | Trigger | Possible until |
| --- | --- | --- | --- | --- |
| F-01 | Names are split wrongly | Stop step 3, read the old column | more than 1 % of a sample is wrong | step 6 |

## Open questions

| Id | Question | Why it matters | Who knows | Needed before | Where we looked |
| --- | --- | --- | --- | --- | --- |
| Q-01 | How are companies stored? | They have no first name | Support | step 1 | 200 random rows |

## Finished when

- The old column and v1 are gone, and nothing in the code names them
