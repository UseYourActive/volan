# gitops

Which version runs where, monitoring and alarms. The [start file of the project](../AGENTS.md) holds here too. Commands and paths on this page are for the folder `gitops/`; commands with `tools/checks` run in the root folder.

## Commands

| What | Command |
| --- | --- |
| What runs where | `node tools/gitops/app.mjs list` |
| Check it | `node tools/gitops/check.mjs && node --test "tools/gitops/*.test.mjs" "tools/sign-in/*.test.mjs" "monitoring/base/show/*.test.mjs"` |
| Try the sign-in with the real Keycloak (Docker, about two minutes) | `node tools/sign-in/try.mjs` |
| Give a realm that is there other values for Google, `invitations` and `trips`, and the client of the app | `node tools/sign-in/values.mjs`; [what it needs](README.md#other-values-for-a-realm-that-is-there) |
| Who may come in | `node tools/sign-in/invite.mjs list` |

## Read

- [What it is and how to run it](README.md)

## Playbooks

Open the one that fits the work; each ends with the check to run.

- [Add or change an alarm or a dashboard](agents/playbooks/alarm-or-dashboard.md)
- [A deploy does not work](agents/playbooks/deploy-problem.md)
