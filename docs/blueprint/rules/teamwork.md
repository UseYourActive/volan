# Tickets, reviews and agents

## Three ways to work

| | Automatic (default) | Guided | Light |
| --- | --- | --- | --- |
| Who works | Agents on GitHub | Sessions of a person, as many as they open | One session |
| Who merges | Agents, when all checks are green | The person | The person |
| A person decides | Only what needs an owner | Plan, result, push, merge | Plan and result |

All three share the rules, checks and lessons, so a project can change its way later.

## Tickets

| Rule | Why |
| --- | --- |
| A ticket can be done without asking: why, current state, scope, criteria, tests, files | Guessing is slow |
| Every ticket has an epic, a type and a priority | It is found and started |
| Every criterion can be proven, and reached by this ticket alone | Otherwise it circles |
| `Depends on: #1, #2` in exactly this form | A script reads it |
| With several repositories epics live in `documentation`, tickets in the repository they change | One place for the whole picture |
| A decision only the owner can take goes to the owner with the options and the value used meanwhile | Work goes on |

## Work

| Rule | Why |
| --- | --- |
| Commit after every working step, in the form `feat(orders): what it does`; the hook `.githooks/commit-msg` refuses another one | An interrupted run loses nothing |
| Whoever writes the code does not review it | Reviews found real faults that tests missed |
| A finding says file, line, what goes wrong with which input, and how to repair it | It can be checked |
| A repair loop ends when the same finding returns or their number does not fall, not after a fixed number | Progress may take longer |
| Two agents never work on the same files at the same time | No conflicts |
| Memory lives in files and tickets, not in the conversation | The next session goes on |
| A run ends with a record: done, unfinished, out of tokens, crashed | Green does not mean done |
| Whatever runs by itself has an alarm within an hour and a button to start it again | It will stop one day |
| No co-author or "generated with" lines in commits and pull requests | The author answers for the work |
