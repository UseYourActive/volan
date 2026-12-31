# Architecture

All diagrams are views of one model, [`model.c4`](model.c4). On the site it opens as pictures you can click through: [the model](https://UseYourActive.github.io/volan/model/). On your computer: `npm run model`.

The chapters follow arc42. One that has nothing to say is not there.

| Chapter | Question |
| --- | --- |
| [Goals](01-goals.md) | What is it for, and what matters most? |
| [Limits](02-limits.md) | What can we not choose? |
| [Around it](03-context.md) | Who uses it, and which other systems does it need? |
| [Parts](04-parts.md) | Which services are there, and who talks to whom? |
| [How it works](05-how-it-works.md) | What happens when somebody signs in, or adds a car? |
| [Where it runs](06-where-it-runs.md) | Computers, clusters, environments |
| [What is the same everywhere](07-same-everywhere.md) | Errors, sign-in, logs, contracts |

How one service looks inside stands in its own `docs/architecture.md`. Known risks are [debt](../debt/README.md), and reasons are [decisions](../decisions/README.md).
