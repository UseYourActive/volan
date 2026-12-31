## The whole picture
The product stands on many libraries, images and actions, and each of them publishes new versions. Updating blindly breaks things; never updating leaves known security holes open and makes the later step bigger. So every update takes the same way: Dependabot opens a pull request in the repository that uses the library, an agent reads the release notes and compares them with our code, and a ticket records the decision with its reasons.

## Goal
Libraries stay current. Every update is judged by its release notes, and the reasons for or against it are written down.

## Who benefits
- Users, because security repairs of libraries arrive quickly.
- Everybody who asks later why a version was chosen.

## What it contains
- **Safe updates,** merged when all checks pass.
- **Updates that need work:** a ticket with the exact change.
- **Rejected updates:** held with the reason, and looked at again, because a reason can disappear.

## Already there
Dependabot in every repository, with a waiting time of a week so that a hijacked release is usually found before it arrives, and `agents/held-updates.json` with the updates we refuse.

## Not part of it
- Replacing one technology by another. That is a decision of its own.
- New libraries for new features. Those are decided in the ticket of the feature.

## Done when
This epic never ends. It is in good order when:
- no library with a known serious hole is in use;
- every pull request of Dependabot is merged, held with a reason, or has a ticket.

## Depends on and affects
Every update runs all checks, so faster checks help here directly. A new version of the shared library affects every service that uses it.

## Risks and open questions
- A library can change behaviour without saying so. The tests are the protection, not the release notes alone.

## Where to read more
- [Rules for updates]({devtools}/docs/blueprint/rules/pipelines.md)
