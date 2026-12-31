---
date: 2026-12-30
---
# Two copies of a service could write the same retry

The code looked first and inserted later, and the index was not unique.
**Rule:** a unique index decides, not a look before the insert.
