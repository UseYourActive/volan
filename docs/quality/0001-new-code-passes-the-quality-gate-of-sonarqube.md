---
status: accepted
date: 2026-12-31
characteristic: maintainability
---
# New code gets grade A at SonarQube, with 80 % of it tested

## Scenario

| Part | |
| --- | --- |
| Who or what starts it | An agent or a person with a pull request |
| What happens | The job `sonarqube` looks at the whole repository after the builds |
| Which part is meant | The code that the pull request adds or changes: Java, Kotlin, TypeScript and the tools |
| Under which conditions | The secret `SONAR_TOKEN` exists; without it the job only says so |
| What the system does | A missed limit makes `ci-ok` red, and nothing is merged |
| Measure | On new code: grade A for security, reliability and maintainability, at least 80 % coverage, at most 3 % copied lines, every hotspot reviewed |

## Why this number

These are the limits of "Sonar way". The free plan allows no others. The builds of the Java parts, the web client and the Android app also have a lowest coverage for all code of the part, and it cannot fall below that. **The build of `tools/` has no such limit**: there only new code is held to a number, so the coverage of all tools together can fall slowly without a red check.

## How it is measured

One analysis for each pull request and each change of `main`. Only a pull request waits for the limits and fails when one is missed. On `main` the analysis reports: a red `main` stops every other merge, and code that was there before SonarQube looked at it would hold up work that has nothing to do with it. What it finds there becomes tickets, once a day. What it looks at, and what it leaves out for which reason, stands in [`sonar-project.properties`](https://github.com/UseYourActive/volan/blob/main/sonar-project.properties).

A run builds only the parts that changed. A part without a build has no coverage in that run, so it is left out of the coverage, and only of that. A pull request loses nothing: the code it changes is in a part that is built. The one exception is `tools/site/`, which belongs to the documentation: without another change in `tools/` its tested lines are not counted. On `main` the coverage of the whole repository therefore holds only the parts of the last run.

Scripts that are tried on a cluster, a phone or a cloud, and the page of the Android app that only the emulator opens, have no coverage; their folders stand in the same file.

## Result

| Date | Value | Conditions |
| --- | --- | --- |

## When it is missed

The builder repairs the code or adds the missing test. **Nobody marks a finding as accepted or false to get past the gate**, and nobody adds a folder to the exclusions for it. Whoever thinks that a rule is wrong says so on the ticket.
