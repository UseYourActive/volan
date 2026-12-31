## The whole picture
Agents on GitHub build this project: they write tickets, code, reviews and documents in all of its repositories, and the owner's computer can stay off. That works only while nothing gets stuck, mistakes are noticed, and the shared limit of the owner's plan is used for real work. This epic collects everything that makes the agents themselves better. It serves the other epics; it is no part of the product.

## Goal
The agents work without help: nothing gets stuck, faults are noticed within an hour, and finished work costs less of the plan than before.

## Who benefits
- The owner, who does not have to watch or approve anything.
- Every other epic, because its tickets are finished sooner and with fewer repairs.

## What it contains
- **Speed:** shorter checks, fewer repeated runs, less waiting for free places.
- **Better tools and instructions** for the roles.
- **Faults of the automation,** which become tickets here by themselves.

## Already there
The orchestrator, the pulse that wakes it, reviews, merging without a person, a record of every run, playbooks, the check of every acceptance criterion, and the button "Repair".

## Not part of it
- Features of the product.
- Paid services. The agents use the plans of the owner only.

## Done when
This epic never ends. It is in good order when:
- no ticket waits longer than an hour without a visible reason;
- a crashed or repeated run leads to a ticket and not to more runs;
- the share of runs without a result goes down.

## Depends on and affects
Changes here affect every running ticket of every repository at once. They are tested with scripts first and merged in small steps.

## Risks and open questions
- A fault in the automation can stop everything or repeat the same run many times. The lessons about agents describe how that happened before.
- The limit of the plan is shared by all agents and the owner's own work.

## Where to read more
- [How the agents work]({devtools}/docs/agents.md)
- [Lessons about agents]({devtools}/docs/blueprint/lessons.md)
