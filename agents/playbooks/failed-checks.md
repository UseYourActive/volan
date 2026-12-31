# Playbook: the checks are red

Open this when the checks of your pull request failed. `ci-ok` only sums up the others, so it is never the cause. Find the first failing job and step, read its error, repeat it here, repair the cause.

## Steps

1. List the checks and take the first red one that is not `ci-ok`.
2. Read only the failed steps, from the first `[ERROR]`, `FAIL` or `not ok` downwards. The last lines usually repeat an earlier error.
3. Repeat it with the command of the table, repair it, and run the quick check.
4. Green here but red there: look for the order of tests, the clock, a shared database or a slower machine before you touch an assertion.
5. The same failure twice means that the approach is wrong. Write down two possible causes in `.agent/progress.md` and test one first.

| Red | Usual cause | Repeat it |
| --- | --- | --- |
| `rules` | A rule of `docs/blueprint/rules`; the line names file and rule | `node tools/checks/run.mjs --base origin/main` |
| `dependencies` | A new library with a known hole or a licence we do not allow | read the summary of the job; choose another version or library |
| `build / test` | Format, a test, or the architecture | the build command in `AGENTS.md` |
| `build / outside` | The image does not start, or behaves differently from the tests inside | start it locally, then run the tests from outside (`AGENTS.md`) |
| `sonarqube` | The quality gate: a finding, copied lines or untested code among what you changed ([the limits](../../docs/quality/0001-new-code-passes-the-quality-gate-of-sonarqube.md)) | open the link at the end of the step; repair the code or add the test |
| `gate-guard` | Fewer tests, a skipped test, a lower limit, a removed job | put back what was removed |
| Everything within a minute | The pull request no longer fits a newer `main` | `git fetch origin main && git merge FETCH_HEAD` |
| "Could not transfer", HTTP 429, "Failed to download action" | An outage, not your change | nothing to repair; run that build here, and say so in the summary. `gh run rerun` is refused to a builder: the next commit, or merging a newer `main`, starts the checks again |

## Commands

```bash
gh pr checks                                    # which checks failed, with links
gh run view <run> --log-failed | head -200      # only the failed steps
node tools/checks/quick.mjs                     # the checks of what you changed
```

## Known mistakes

- Repairing the last error line instead of the first failing step.
- Lowering a limit, `@Disabled`, `it.skip` or `continue-on-error`: the gate guard refuses it.
- Marking a finding of SonarQube as accepted or false, or leaving a folder out, to get past the quality gate. It is repaired in the code.
- Deleting a test because behaviour changed on purpose. Change what it expects and say why in the commit.
- Calling an unreliable test repaired after one green run. Run it ten times.

## Check

`gh pr checks` shows every check green, `gate-guard` too, after your repair is on GitHub.
