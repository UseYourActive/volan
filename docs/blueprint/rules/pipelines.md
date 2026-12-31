# Pipelines, updates and releases

| Rule | Why | Checked by |
| --- | --- | --- |
| One required result, `ci-ok`, that needs all jobs | New jobs cannot be forgotten | ruleset of the repository |
| Outside actions are pinned to a full commit | A tag can be moved | `workflows` |
| Rights are named at the top and as small as possible | A stolen token can do little | `workflows` |
| Every job has a time limit | A hanging step costs hours | `workflows` |
| No `\|\| true`, no `continue-on-error` | Failures would be hidden | `workflows` |
| Only what the change needs runs, and nothing twice | Waiting is the most expensive part | review |
| One job saves the Maven cache, the others only read it, all with the same key | The first to save wins, and half a cache makes every job download | `workflows` |
| What `main` checks, the pull request checks too | `main` stays green | review |
| Downloads have patience, waits have a budget and say what they wait for | Outages are not faults of the change | review |
| An image is built once and moves through all environments | What was tested is what runs | release |
| A version is a section in `CHANGELOG.md`; the tag and the release follow by themselves | Nobody forgets a step, and the notes are for people | `release.yml` |
| A release has a list of its parts and a proof of origin | A new hole can be traced | release |

## Which tool looks at what

| Tool | Finds | Runs | Then |
| --- | --- | --- | --- |
| Dependabot | New versions, known holes | weekly | pull request, see [Updates](#updates) |
| Dependency review | A new library with a hole or a wrong licence | pull request | blocks |
| CodeQL | Security faults in code | pull request, weekly | ticket |
| SonarQube | Bugs, copies, untested code | pull request, `main` | ticket |
| Trivy | Holes in images and libraries, unsafe settings, keys in files | pull request, images also weekly | blocks; weekly: ticket |
| zizmor | Unsafe pipelines | pull request | blocks |
| Scorecard | Weak settings of the repository | weekly | ticket |
| GitHub push protection | Keys and passwords | push | the push is refused |
| Our own checks | The rules of these pages, also keys before a commit | commit, pull request | blocks |
| ArchUnit | Broken structure of the code | every build | blocks |
| JaCoCo | Code that no test runs | every build | blocks |
| PIT | Tests that do not notice a mistake | pull request: changed classes; weekly: all | blocks; weekly: ticket |
| Contract check | A change that breaks clients | pull request | blocks |
| Load test | A missed speed target | weekly | ticket |
| Harden-Runner | Where a job connects to | publishing and releases | shown in the run |
| List of parts, proof of origin | Which version holds a hole, and who built it | publishing | kept with the image |
| Unreliable tests | A test that fails and passes on the same commit | daily | ticket |
| Times of the checks | A job above its budget | daily | ticket |

CodeQL, dependency review and the proof of origin need a public repository, or a paid plan for a private one. SonarQube needs an account, which is free; without it that step is left out.

**The quality gate of SonarQube is a rule, not advice.** On the code a pull request adds, "Sonar way" asks for grade A in security, reliability and maintainability, at most 3 % copied lines, every risky place looked at, and, where the pipeline sends it, 80 % coverage. A red gate sends the pull request back to its builder like any other red check. Nobody marks a finding "won't fix" to get past it. Limits and rules of our own need a paid plan there, so ours are checked in the build.

**A finding that is no fault** gets its reason where the tool looks for it, and nowhere else: `.trivyignore`, `.github/zizmor.yml`, `.github/codeql/codeql-config.yml`, or, for Scorecard, `scorecardAccepted` in the settings of the devtools. A finding in a line of code is dismissed on GitHub with its reason.

## Updates

1. Dependabot waits seven days after a release, because a hijacked version is usually gone by then.
2. Patch notes are read together with how we use the library.
3. Small updates merge when all checks are green. Big ones become a ticket with the needed changes.
4. A refused update stands in `agents/held-updates.json` with its reason and what would end it, and under `ignore` in `.github/dependabot.yml`. Its ticket is opened again when that happens.
5. A new long-term version of Java, Quarkus or Angular becomes an idea two months after it appeared, and the ticket writer makes an epic of it.

An entry of `agents/held-updates.json` ends with a `date` or with a `release`, on wish only one whose file says what we wait for:

```json
{
  "name": "Library 2",
  "dependency": "org.example:library",
  "versions": ">=2",
  "reason": "Our framework works only with version 1.",
  "ticket": 63,
  "until": { "release": { "repository": "example/framework", "from": "4.0", "file": "pom.xml", "contains": "<library.version>2" } }
}
```
