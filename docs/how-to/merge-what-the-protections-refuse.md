---
checked: 2026-12-31
---
# How to merge a change that the protections refuse

**When:** an agent removed a contract or tests because the ticket asked for it, and a ticket for the owner says so · **You need:** the rights of the owner

`gate-guard` and `rules` keep agents from doing this by themselves, and a red check stops everybody. So the owner looks, and opens the gate for one merge.

1. Open the pull request. Under "Files changed", nothing may be gone that the ticket does not name
2. Look at the red checks. Allowed are only `gate-guard`, `rules` with "the contract was removed", and `ci-ok`, which repeats them. **If something else is red, stop** and write it on the ticket
3. Note the title and the branch, and press "Close pull request". Do **not** delete the branch
4. Open https://github.com/UseYourActive/volan/compare , choose the branch, and make a new pull request with **the same title**, because the title decides the next version. Text: `Closes #<ticket>`. `gate-guard` accepts it from the owner
5. Wait until only `rules` and `ci-ok` are red
6. Open [the rules](https://github.com/UseYourActive/volan/settings/rules), then `main`. Set "Enforcement status" to "Disabled" and save
7. Press "Squash and merge" in the pull request
8. **At once** set the rule `main` back to "Active" and save

**It worked when:** the rule is "Active" again, and the run of [Checks](https://github.com/UseYourActive/volan/actions/workflows/checks.yml) on `main` is green.

**If it did not:** set the rule to "Active" first. Then press "Revert" in the merged pull request.
