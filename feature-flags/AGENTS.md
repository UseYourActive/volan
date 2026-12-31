# feature-flags

What is switched on. The [start file of the project](../AGENTS.md) holds here too. Commands and paths on this page are for the folder `feature-flags/`; commands with `tools/checks` run in the root folder.

## Commands

| What | Command |
| --- | --- |
| After a change of a flag | `node tools/flags/build.mjs` |
| Check it | `node tools/flags/build.mjs --check && node --test "tools/flags/*.test.mjs"` |

## Read

- [What it is and how to run it](README.md)

## Playbooks

Open the one that fits the work; each ends with the check to run.

- [A feature flag: add, switch, remove](agents/playbooks/feature-flag.md)
