# garage

A business service. The [start file of the project](../../AGENTS.md) holds here too. Commands and paths on this page are for the folder `services/garage/`; commands with `tools/checks` run in the root folder.

## Commands

| What | Command |
| --- | --- |
| Put the code into its usual form | `mvn com.spotify.fmt:fmt-maven-plugin:format -P outside` |
| Build and test | `mvn verify` |
| Start it on this computer, stop it | `node localdeployment/local.mjs up`, `node localdeployment/local.mjs down` |
| Test the running service | `mvn -P outside verify -pl '!app' -Dgroups='smoke\|contract\|system'` |

## Read

- [What it is and how to run it](README.md)
- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)
- [The rules behind the days and prices of papers](docs/paper-rules.md), with their sources

## Playbooks

Open the one that fits the work; each ends with the check to run.

- [Playbook: a database change](agents/playbooks/database-change.md)
- [Playbook: a make or model is missing or has a wrong name](agents/playbooks/car-list.md)
- [Playbook: a rule of the business](agents/playbooks/domain-rule.md)
- [Playbook: an export or another output format](agents/playbooks/exporter.md)
- [Playbook: the parking zones of a city](agents/playbooks/parking-data.md)
- [Playbook: a REST endpoint](agents/playbooks/rest-endpoint.md)
