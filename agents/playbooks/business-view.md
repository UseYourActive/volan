# Playbook: compare the product with others, or draw a process

Open this for a comparison with other products, a SWOT, a business model, or a process of people as BPMN.

## The business view

1. Copy the [template](../../docs/blueprint/templates/business-view.md) to `docs/business/<name>.md`. A long comparison may be a page of its own.
2. List every product the owner named, and look for the local ones nobody named.
3. Read their own pages, store entries and prices, and note the day. Nothing comes from memory; if something well known is not on these pages, mark it.
4. Take our own column from the code and the tickets, as strictly as those of the others: today, in work, later, will not, no plan.
5. Fill the table first, then count, then write the result. The headline follows from the table.
6. For everything others have and we do not: build it, or say under "Not copied" why not. What is missing from the plan becomes an idea.

## A process

1. Copy the [template](../../docs/blueprint/templates/process.md) and the `.bpmn` file of its [example](../../docs/blueprint/templates/examples/process.md) to `docs/business/`.
2. One lane for each who acts, at most about twelve steps, a word on each way out of a decision.
3. `node tools/checks/processes.mjs <file>` draws the picture. Look at it: complete labels, no line through a text.

Mermaid stays for states and for calls between programs, LikeC4 for the architecture.

## Known mistakes

- "They do not have it", when their page only did not mention it.
- Their own numbers written as if somebody had counted them.
- What is planned for us compared with what works for them.
- A personal opinion about a rival. What they offer is enough.
- The number of a new ticket written down before GitHub has given it.

## Check

`npm test && npm run build`, and `node tools/checks/run.mjs processes links`.
