# Playbook: the architecture changes

Open this when a service, a contract, an event or a neighbour comes, goes or changes.

1. Change `docs/architecture/model.c4` first. A part that is a repository names it in `metadata`; a part of somebody else is `external`. A relation says what it is for, with a verb: "Asks for prices", not "uses".
2. Look at the views: `npm run model`. A picture with more than about twelve parts is not read; make a second view.
3. Look which chapters show the same as text or as a small Mermaid diagram, and change them too: `grep -ril "<name>" docs`.
4. A reason that somebody will ask for in a year is a [decision](../../docs/blueprint/templates/decision.md). A new neighbour also gets its line "when it is away".
5. A new word goes into the glossary.

## Known mistakes

- A diagram drawn from memory. Read the contracts in `api-management` of the services first, then draw.
- The plan drawn as if it were true. What is not built yet belongs into `docs/changes`.
- An arrow without a sentence, or in both directions: who asks, who answers?

## Check

`npm test && npm run diagrams && npm run build`, then `node tools/site/compare.mjs`.
