## The whole picture
This project was made from the blueprint, a repository of rules, templates, checks and working code that several projects share. The blueprint keeps getting better, and so does this project: it learns lessons, repairs faults and improves files that came from there. Both directions have to stay visible, or nobody can say which version the project follows, what an update changed here, and what this project gave back. This epic keeps that together.

## Goal
The project follows the newest release of the blueprint within a day of its checks being green, and everything it learned that helps other projects is offered to the blueprint.

## Who benefits
- The owner, who sees in one place what an update changed and what is still open.
- Every other project from the same blueprint, because a fault repaired here is repaired there too.

## What it contains
- **Updates that arrive:** each release becomes one pull request, "chore: update the blueprint to ...". What it could not join, because this project changed the file, becomes a ticket "Improvements of the blueprint to look at".
- **Updates that fail:** when the new files break a check here, a ticket makes the project fit them.
- **What goes back:** new lessons and better shared files, in a pull request in the blueprint.

## Already there
- The version followed now is `version` in `.blueprint.json`, with the commit it came from.
- What every update changed: [the pull requests of the updates](https://github.com/{repository}/pulls?q=is%3Apr+%22update+the+blueprint+to%22+in%3Atitle). Each lists the files written, removed and left alone.
- What is new in each release: the releases of the blueprint, named in `blueprint` of [settings.json]({devtools}/agents/settings.json).
- The workflow "Blueprint" compares both once a day.

## Not part of it
- New versions of libraries; they belong to the epic about dependency updates.
- Decisions of this project that only make sense here. They stay in its own documents.

## Done when
This epic never ends. It is in good order when:
- the version here is the newest release, or a ticket says why not;
- no ticket about an update waits longer than a week;
- no repaired shared file waits to be offered to the blueprint.

## Depends on and affects
An update can change checks, pipelines and the rules of the agents, so it affects every open ticket. It merges only when all checks of this project are green.

## Risks and open questions
- A file changed on both sides is joined by hand, in a ticket. The longer it waits, the harder it gets.
- When the blueprint is private and its pipeline has no free minutes left, it makes no release, and nothing arrives here.

## Where to read more
- [In step with the blueprint]({devtools}/docs/agents.md#in-step-with-the-blueprint)
- [Lessons that all projects share]({devtools}/docs/blueprint/lessons.md)
