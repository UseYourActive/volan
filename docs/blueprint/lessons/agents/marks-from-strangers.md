---
date: 2026-12-30
---
# A stranger could have changed the state of the automation

Scripts read their own hidden marks from all comments of a ticket, and in a public repository anybody can write one.
**Rule:** a script that reads its state from comments, titles or labels checks the author first. Test it with the same mark from another user.
