## The whole picture
The code is written by many agents in parallel, so mistakes that nobody looks for would stay. Tools look all the time: for security holes in our own code, for bugs and code that is hard to maintain, for libraries and images with known holes, and for secrets in files. A finding helps only when somebody repairs it. This epic is the way from a finding to its repair: alert, ticket, pull request, closed alert.

## Goal
Findings are repaired soon, the most serious first, so that the code can be trusted.

## Who benefits
- Users, whose data the product protects.
- The agents, who read and change this code every day.

## What it contains
- **Security alerts** on `main`: one ticket per rule; critical ones get P0, high ones P1.
- **Findings about quality:** one ticket per rule, after all other work.
- **New code** is stopped earlier: a pull request with a serious new finding is not merged.

## Already there
The checks of every repository, the gate guard that keeps a pull request from weakening them, and the reviews of the security reviewer.

## Not part of it
- Who may use which function: that belongs to the feature.
- Ordinary updates of libraries: they have an epic of their own.
- Switching a rule off to get rid of a finding.

## Done when
This epic never ends. It is in good order when:
- no critical alert is open, and no high alert is older than a few days;
- every alert dismissed as false has a written reason.

## Depends on and affects
Repairs touch code of every other epic, so they stay small: one rule, one pull request.

## Risks and open questions
- A repair can change behaviour. Every one needs a test that shows the hole is closed.

## Where to read more
- [Security rules]({devtools}/docs/blueprint/rules/security.md)
- [Open questions]({main}/docs/open-questions.md)
