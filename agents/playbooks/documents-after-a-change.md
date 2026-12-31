# Playbook: the documents after a change of behaviour

Open this when your change makes something behave differently. A reviewer looks for every statement that became false, also in files you did not open.

## Steps

1. Write down, before you search, what was true and is not any more: "only the customer cancels an order", "an order has four states".
2. Search all documents for the subject of each sentence: the everyday word **and** the names in the code. Search without regard to capital letters, otherwise the start of a sentence is missed.
3. Read each hit as a sentence and correct the false ones. Look above all for "only", "every", "always", for lists of causes or steps, for numbers, and for diagrams.
4. A new state, setting, column or cause needs a sentence that says what it is for. A generated table is not enough.
5. A requirement is met better or worse: correct `docs/requirements.md` and the quality target.
6. Read your own new sentences against the code once more: is there a case in which they are false?
7. The same statement in another repository, above all in the documentation, becomes a ticket there.

## Commands

```bash
git grep -niE "cancel|OrderStatus" -- '*.md' '*.puml' '*.mmd' '*.c4' '*.yaml'
```

## Known mistakes

- Correcting only the page that names the changed class.
- Correcting a generated table and not the text above it.
- A correction that says too much. "A cancelled order is never paid" is false for one that was paid before.

## Check

No check reads prose. Name in the summary the words you searched for and the places you corrected.
