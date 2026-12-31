---
checked: 2026-12-31
---
# How to let our pipeline do the analysis of SonarQube

**When:** once, after the job `sonarqube` is on `main`, and again when the token ends · **You need:** the rights of the owner on GitHub and at SonarQube Cloud

Do the steps in this order and without a break: SonarQube refuses our analysis until step 3 is done, and the checks are red until then.

1. **Make the token.** Open https://sonarcloud.io/account/security , enter the name `volan pipeline`, press "Generate token" and copy it. It is shown only once. It never goes into Git, a ticket, a comment or a chat
2. **Enter it.** Open [the secrets for the pipeline](https://github.com/UseYourActive/volan/settings/secrets/actions), press "New repository secret", name `SONAR_TOKEN`, value: paste. Then `SONAR_TOKEN` stands in the list. Under "Variables" there is already `SONAR_ORGANIZATION` with `useyouractive`
3. **Switch the automatic analysis off.** Open [the project](https://sonarcloud.io/project/analysis_method?id=UseYourActive_volan), "Administration", "Analysis Method", and switch "Automatic Analysis" off
4. **Try it.** Open the newest run of [Checks](https://github.com/UseYourActive/volan/actions/workflows/checks.yml) on `main` and press "Re-run all jobs"

**It worked when:** the job `sonarqube` of that run is green and its step "SonarQube" ends with a link to the result.

**If it did not:**

- "You are running CI analysis while Automatic Analysis is enabled": step 3 is missing. Do it, then "Re-run failed jobs"
- "Not authorized", or the project is not found: the token is wrong or ended. Make a new one and enter it under the same name
- "SonarQube is not set up for this run": the secret has another name, or the pull request is one of Dependabot or of a fork. Those get no secrets, and that is right
- "QUALITY GATE STATUS: FAILED": the analysis works, and it found something. An agent repairs it in the code

**The way back:** delete the secret `SONAR_TOKEN` and switch the automatic analysis on again. The checks are then green without SonarQube.
