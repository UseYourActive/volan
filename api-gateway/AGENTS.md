# api-gateway

Which path leads to which service. The [start file of the project](../AGENTS.md) holds here too. Commands and paths on this page are for the folder `api-gateway/`; commands with `tools/checks` run in the root folder.

## Commands

| What | Command |
| --- | --- |
| After a change of the routes | `node tools/gateway/build.mjs` |
| Test them | `node --test "tools/gateway/*.test.mjs"` |
| Try them with the real gateway | `node tools/gateway/try.mjs` |

## Read

- [What it is and how to run it](README.md)

## Playbooks

Open the one that fits the work; each ends with the check to run.

- [Open a path to the outside](agents/playbooks/open-a-route.md)
