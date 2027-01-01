# Documents

Start from the question, not from the template.

| Question | Document | How long it lives |
| --- | --- | --- |
| What must the system do? | requirement with a number | while it holds |
| What does a person experience? | use case | while it holds |
| Who else does this, and what do we do better? | business view | with a date of the last check |
| What happens between people, step by step? | process as BPMN | while it holds |
| Which parts are there, who talks to whom? | model and diagrams | changes with the code |
| Why like this? | decision | forever |
| How fast, safe, reliable must it be? | quality target | while it holds |
| What do we know is not right? | debt | until it is paid |
| How do we get from old to new? | change plan | until the change is done |
| What broke, and why? | fault analysis | forever |
| How does this thing work that everybody forgets? | knowledge note | with a date of the last check |

They form a circle: a fault shows a debt, the debt causes a change, the change needs a decision, and the lesson becomes a check.

| Rule | Why | Checked by |
| --- | --- | --- |
| One truth in one place; everything else links to it | Copies drift apart | review |
| Documents change in the same pull request as the behaviour | Later means never | review |
| The start file has one page | It is read in every session | `start-file` |
| Links lead somewhere | A dead link is worse than none | `links` |
| Decisions, targets and debt have no gaps | A gap is a decision nobody took | `documents` |
| Diagrams are text (LikeC4 for the architecture, Mermaid for states and calls, BPMN for the processes of people); the model of the whole project is one file | They can be compared with the real repositories | `compare.mjs` in documentation, once a day |
| A process has a start, an end, a word on each way out of a decision, and a picture that is up to date | A diagram that looks right is believed | `processes` |
| Generated files are never edited by hand | The next run removes it | review |
| A sentence "X checks this" is true today | Readers stop looking | review |
| Short sentences, plain words, a new term explained once | Everybody understands it | review |
