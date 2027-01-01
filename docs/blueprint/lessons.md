# Lessons

One file per lesson in `lessons/<group>/`. The file names say what happened, so list the folder of your work and open what fits:

| Group | About |
| --- | --- |
| `agents` | Agents, tickets, reviews, automation |
| `ci` | Pipelines, caches, scanners, outside services |
| `java` | Server code and its tests |
| `database` | Tables, scripts, transactions |
| `messaging` | Queues, events, calls that move money or goods |
| `security` | Access, secrets, networks |
| `operations` | Deploys, settings, monitoring |
| `frontend` | Pages and browser tests |
| `documentation` | Documents, sites, diagrams |
| `data` | Imports, rules taken from the real world |
| `scripts` | Shell, PowerShell, Windows, images |

**When to add one:** something failed in a way that could happen again, or cost more than an hour. Or something **worked** so well that the next one should do it the same way: another order of the code, a tool, a way to test. Say what it replaced and what got better, with a number where there is one. First look for a lesson that already tells it.

```markdown
---
date: 2026-12-30
---
# What went wrong, or what worked better, in one line

What happened, and the cause.
**Rule:** what to do from now on.
```

At most five lines of text. If a check can prevent it, write the check and name it. Remove a lesson that is no longer true.
