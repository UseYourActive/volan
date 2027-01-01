# How the agents work

You write an idea; the rest happens on GitHub, in all repositories of the project. The agents run in this repository and work in the others. A project in one repository has only that one: everything below that speaks of several is then about the same one, and its parts are listed under `parts`. The list of repositories is [repositories.json](../agents/repositories.json), the rules a project may change are in [settings.json](../agents/settings.json).

```mermaid
flowchart TD
  Innovator[Idea agent] --> Judge{Judge}
  Judge -- rejected --> Reasons[Closed with reasons]
  Judge -- accepted --> Writer
  Idea[Your issue labelled idea] --> Writer[Ticket writer]
  Writer --> Ready[Tickets in the repositories they change]
  Ready -- new page --> Mockup[Designer: mockup] --> Build
  Ready -- larger change of a service --> Plan[Architect: plan] --> Build
  Ready --> Build[Builder on its own branch]
  Build --> PR[Pull request]
  PR --> CI{Checks}
  CI -- failed --> Build
  CI -- same failure again --> Debug[Debugger] --> PR
  CI -- green --> Review{Reviewers}
  Review -- changes requested --> Build
  Review -- approved --> Merge[Merge, close ticket]
  Merge --> Ready
```

## What you do

| You want | You do |
| --- | --- |
| Something new | Open an issue with the form "Idea" in `documentation`. One sentence is enough |
| To stop everything | Set the variable `AGENTS_ENABLED` of this repository to `false`. Running agents finish |
| To see why a ticket waits | Actions → Orchestrator → newest run: a table with every open ticket and its reason |
| To repair the automation | Actions → Repair → Run workflow. It works from a phone |
| To overrule the judge | Reopen the idea with the label `idea` |
| To know what only you can do | Issues with the label `needs-owner` |

## Labels

| Label | Meaning |
| --- | --- |
| `idea` | Raw idea; the ticket writer makes tickets of it |
| `idea:proposed` | Idea of the idea agent; waits for the judge |
| `epic` | A bigger goal; its tickets are sub-issues |
| `agent:ready` | Complete ticket; starts when what it depends on is closed |
| `agent:working` | An agent has started it |
| `agent:waiting` | Out of tokens or stopped; tried again after 30 minutes, without a limit |
| `agent:blocked` | Cannot be finished as written; the ticket writer decides |
| `role:*` | Who builds it; without one the kind of the repository decides |
| `design:mockup` | A new page: the designer draws it before it is built |
| `design:system` | A larger ticket for a service: the architect plans tables, contract and faults before it is built |
| `type:*`, `P0` to `P3` | Kind of ticket, and its priority; lower goes first |
| `improvement` | Came from the idea agent; at ten open ones it pauses |
| `needs-owner` | Only the owner can do this |

## From ticket to merge

**A ticket starts** when it has `agent:ready` and an epic, everything after `Depends on:` is closed, and nobody else changes its files. `Depends on: #1, shop-web#2` also names tickets of other repositories. `Not before: 2027-01-01` waits for a date.

**Files decide what runs together.** The section "Where to look" of a ticket is compared with the open pull requests and the tickets at work. Documents, the contract, `application.properties` and the list of checks are shared, because Git merges changes in different places of them. Two agents never work on the same code file.

**The places for agents** (`AGENTS_PARALLEL`) are shared by all repositories. Work that has begun goes before new tickets, then priority counts, then the repository with fewer agents at work.

**Every criterion needs a proof** that another agent can repeat: a test, a command with its output, or a screenshot. Without it the run counts as unfinished. The code reviewer checks each proof itself. Each finished run of a builder renews the summary and the proofs in the text of its pull request; the builder is asked to describe the whole work there, not only its last run.

**Which reviews a pull request needs** follows from its files and the kind of its repository (`reviews` in `settings.json`). A later review starts with the points of the earlier one, then reads what changed.

**Approved pull requests land together.** Up to eight are merged into one branch, tested once, and then merged one by one. When `main` is red, only its repair lands.

## Blocked tickets

Some tickets cannot be finished as they are written: a criterion contradicts another one, needs something no run can do, or waits for something that cannot happen. A builder or reviewer then returns `blocked` with the criterion, the reason, a proof that can be repeated, and a proposal.

1. The report becomes a comment, and the ticket gets `agent:blocked`. Without a proof it counts as unfinished work instead.
2. No builder or reviewer starts on it. The ticket writer checks the proof and answers: **correct** the criterion, **split** the work, let it **depend** on another ticket, or show how it is **possible**.
3. The label is removed, and the ticket continues on its own branch and PR with the work it had.

A requirement, a test or a threshold is never weakened for it. How often a ticket was tried decides nothing; only what is known about it does.

### Tickets that wait for each other

An agent sees only its own ticket. The orchestrator therefore looks at all of them together after each decision, also across repositories. A circle, and a pull request rejected twice for the same reason, go to the ticket writer as blocked, once, with the proof.

## The limit of the plan

The agents use the subscription of the owner, first `AGENT_PLAN_TOKEN` and then, if there is one, `AGENT_PLAN_TOKEN_2`. Nothing is paid per use.

| Moment | What happens |
| --- | --- |
| While an agent works | Its commits are pushed every two minutes, its notes are kept on the ticket. `git commit` refuses a wrong name or a secret before the commit is made, because a pushed one is not taken back |
| A run meets the limit | It is noted for all. No agent starts; merging and checks go on |
| After 30 minutes, or at the reset | One run tries. The others wait for it |
| The try gets an answer | All waiting work continues from its notes and commits |

To see it once without waiting for a real limit, start the workflow "Agent" by hand with `rehearse-limit`.

## Nothing stays stuck

GitHub starts schedules late or not at all, so the *pulse* starts itself again every few minutes (`pulseMinutes`), and with it the orchestrator and all regular work. In between it uses no machine.

| Found | What happens |
| --- | --- |
| An agent crashed | Its work pauses 10 minutes, then 20, 40, at most 60. After five crashes in a row the debugger gets a ticket |
| All agents crash | A ticket for the owner |
| A workflow failed on `main` | Run again once, then an urgent ticket |
| Nothing merged for two days although tickets are ready | A ticket for the owner with the likely causes |
| A ticket without epic, type or labels | The ticket upkeep fills them in every two hours |
| An epic whose text no longer fits its tickets | The ticket writer writes it again |

**A private project** has fewer free minutes and no wait timer, so the pulse cannot start itself again. There every check, agent and label starts one when the last is older than 30 minutes: while there is work, it goes on. When nothing happens, only GitHub's schedule is left, and that can take many hours. This concerns new pull requests of Dependabot, daily work, and agents that wait for the limit of the plan. Actions → Pulse → Run workflow wakes everything at once, also from a phone. A public project does not have this gap.

When nothing starts at all and a red run has no log, open its page: GitHub says there that the minutes of the month are used up. They come back with the next month of your plan.

**Other repositories hold no secret of the agents.** That is why the pulse has to look at them: a finished check there is seen a few minutes later, not at once.

## What the tools find

Every repository checks itself. What cannot stop a pull request becomes a ticket in the repository it is about, with a role, a priority and an epic, and is built like any other.

| Workflow | How often | Tickets for |
| --- | --- | --- |
| Findings | daily | alerts of CodeQL and Scorecard, SonarQube, tests that fail only sometimes, held updates whose reason is gone, switches whose time is over, new long-term versions |
| Deploy to test | every 30 minutes | brings every version of `main` with green checks to `test`, through a pull request in `gitops` |
| Whole project | daily | runs all repositories together in a cluster and tests them; a failure becomes a ticket |
| Alarm | when the cluster calls | an alarm becomes a ticket in the repository of its service |
| Updates | every 30 minutes | pull requests of Dependabot: the dependency analyst reads the release notes and our code |
| Pipelines | daily | jobs above their budget (`budgets` in `settings.json`); it also removes old caches |

```mermaid
flowchart LR
  PR[Pull request of Dependabot] --> Analyst{Dependency analyst}
  Analyst -- safe --> Green{Checks} -- green --> Merged[Merged by itself]
  Green -- red --> Builder[Ticket for a builder]
  Analyst -- needs changes --> Builder
  Analyst -- not now --> Held[Held with its reason] -- reason gone --> Architect[Ticket for the architect]
```

From each tool only a few tickets are open at once, so findings never crowd out features; serious security alerts have no limit. `node tools/orchestrator/<script>.mjs --dry-run` shows what would be opened.

## In step with the blueprint

The shared files of every repository come from the blueprint named in `settings.json` (`null`: no sync). The workflow "Blueprint" looks once a day, in both directions.

```mermaid
flowchart LR
  Release[New release of the blueprint] --> Update{Files}
  Update -- only the blueprint changed them --> PR[Pull request] -- green --> Merged[Merged by itself]
  Update -- both changed them --> Join{Can be joined} -- yes --> PR
  Join -- no --> Ticket[Ticket for a builder]
  PR -- red --> Ticket
  Lesson[New lesson, a better shared file, or a new tool, check or playbook] --> Keeper{Blueprint keeper}
  Keeper -- helps others --> Back[Pull request in the blueprint] -- reviewed, green --> Release
  Keeper -- only ours --> Stays[Stays here]
```

| Question | Answer |
| --- | --- |
| Whose is a file? | `.blueprint.json` lists those of the blueprint. An update never writes into any other; what got better in the code we started from becomes a ticket |
| We changed or removed a shared file | Our change is kept, joined with the new text where that is possible. A removed file stays removed |
| Who reviews an update? | Nobody again: it was reviewed in the blueprint, and the checks here decide. Work in the blueprint is reviewed by our reviewers |
| The update changes the gate guard, or leaves fewer tests | Only the owner may propose that: a ticket `needs-owner` has a link that opens the pull request |
| We are private, the blueprint is public | Updates arrive, nothing goes back |

What has been judged is in `blueprint.json` on the branch `agent-runs`, so nothing is looked at twice.

## Regular work

| Role | How often | Where |
| --- | --- | --- |
| Improver: makes the agents better, from their numbers | daily | devtools |
| Idea agent | daily | documentation |
| Release manager | daily, one repository after the other | services, libraries, web |
| Test writer, dependency auditor | weekly, one after the other | services, libraries, web |
| Docs keeper | weekly, one after the other | all |
| Blueprint keeper: gives back what helps other projects | when there is something new, at most daily | the blueprint |
| Twelve-factor auditor | monthly, one after the other | services |

## Measuring the runs

Every run leaves a record on the branch `agent-runs`: role, repository, ticket, result, time, and what it used of the plan. `node tools/orchestrator/run-stats.mjs` shows the last seven days per role, `run-stats.mjs 14` two weeks. Each run also writes into its summary where its time went.

## What keeps it safe

| Rule | How |
| --- | --- |
| `main` takes only pull requests with green `ci-ok` and `gate-guard` | Ruleset; the agents' App may not change it |
| A pull request cannot weaken the checks that judge it | The gate guard runs from `main` |
| The model cannot push, merge or open pull requests | It gets a token that reads; tested scripts do the rest |
| Roles and tools come from `main` | Never from the branch being worked on |
| Text of strangers is no instruction | Only people with write access and the App itself count |
| Only listed repositories are touched | The tokens are made for them alone |
| No commit or text names an AI tool | Such lines are removed before they reach GitHub |

## Changing the agents

Roles are in `agents/roles/`, one file each; tools they may use are named there and defined in `agents/mcp.json`. The extra tools, all free:

| Tool | What for | Roles |
| --- | --- | --- |
| `angular` | The rules and documents of the Angular version in `web/` | Frontend developer |
| `context7` | Documents of every other library; its free plan has 1,000 calls a month | Builders, architect, debugger, writers of documents and tests, domain specialist, improver |
| `devtools` | Why a page is slow or keeps memory | UI tester |
| `likec4` | The model of the architecture | Architect, writers of documents |
| `playwright` | Uses the pages in a browser | UI tester, designer |
| `quarkus` (a trial) | Searches the documents of our Quarkus version, gives rules for its extensions, starts a service and reads its log | Backend developer |
| `sonarqube` | What SonarQube found; only when the project has a token for it | Backend and frontend developer, debugger |

`devtools` sends no usage statistics and no addresses of pages to Google. A new tool also goes into both lists of `.github/workflows/agent.yml`; a test compares them.

`quarkus` is tried until the day in [open question Q5](open-questions.md). `"trials": { "quarkus": false }` in `settings.json` takes it away at the next run. Its program is fetched before the model starts and must have the SHA-256 in `agents/mcp.json`; its search also fetches an image of 316 MB while the model already works, so it answers about half a minute later. When something of this fails, the run goes on without it. Only its tools that search, start, stop and read are allowed; those made to write into a project are refused. One exception stays: `quarkus_start` writes an `AGENTS.md` into a folder that has none, and the role deletes it again. The server learns our version from the property `quarkus.platform.version` in `commons/parent/pom.xml`. Under another name it would list no rules for our extensions and search the documents of its own default version without a warning; a test holds the name.

A change here affects every repository at once, so it goes through a pull request like any other, with the tests in `tools/`.
