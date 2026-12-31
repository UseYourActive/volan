# iac

The cloud, as text. The [start file of the project](../AGENTS.md) holds here too. Commands and paths on this page are for the folder `iac/`; commands with `tools/checks` run in the root folder.

## Commands

| What | Command |
| --- | --- |
| Put the code into its usual form | `node tools/iac/terraform.mjs fmt` |
| Check it | `node tools/iac/check.mjs && node tools/iac/terraform.mjs validate && node tools/iac/terraform.mjs test` |
| Test the tools | `node --test "tools/iac/*.test.mjs"` |

## Read

- [What it is and how to run it](README.md)

## Playbooks

Open the one that fits the work; each ends with the check to run.

- [Add or change something in the cloud](agents/playbooks/cloud-resource.md)
