# web

The web client. The [start file of the project](../AGENTS.md) holds here too. Commands and paths on this page are for the folder `web/`; commands with `tools/checks` run in the root folder.

## Commands

| What | Command |
| --- | --- |
| Get the libraries | `npm ci --ignore-scripts` |
| Start it, with sign-in and services played | `npm start` |
| Put the code into its usual form | `npm run format` |
| Check the code, test the components | `npm run lint && npm test` |
| Test the image in a browser | `npm run e2e` |
| Take a picture of every page and measure its design | `npm run pictures` |
| Measure how quick the pages are on a phone | `npm run speed` |

## Read

- [What it is and how to run it](README.md)
- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)
- [How a page looks and behaves](docs/design.md)

## Playbooks

Open the one that fits the work; each ends with the check to run.

- [Playbook: a page of the client](agents/playbooks/client-page.md)
