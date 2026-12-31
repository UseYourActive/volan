---
checked: 2026-12-30
sources:
  - docs/decisions of the orders service
---
# The outbox

A table in which a service keeps messages until the queue has accepted them.

The message is written together with the data. A sender reads the rows in order, sends them and marks them.

**The trap:** a message can arrive twice, when the service stops between sending and marking. The receiver remembers the numbers it has seen.

**See also:** [the decision](decision.md)
