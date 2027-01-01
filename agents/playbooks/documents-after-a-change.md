# Playbook: the documents after a change

Follow this before you hand in, also after a review. A reviewer looks for every false statement: sentences you wrote, and old ones your change made false, also in files you did not open.

## Your own sentences

Read the diff once for its sentences alone: documents, comments, contracts, database scripts, messages and the text of the pull request.

1. Prove each one: run it, or find the line of code that shows it. What a library or another program does is tried with the version we use, not remembered.
2. Look for the case in which it is false: the second time, a failure, no connection, an empty or a full list, another language, another environment. "Only", "every", "never", "until", "at most" and each number need this most.
3. Something that is only planned is written as planned.
4. What you cannot prove, leave out, or say only the part you can prove. A shorter true sentence is better than a complete one.

After a repair, do this again for the sentences of the repair.

## Old sentences

1. Write down, before you search, what was true and is not any more: "only the customer cancels an order", "an order has four states".
2. Search the whole repository for the subject of each sentence: the everyday word **and** the names in the code. Search without regard to capital letters, otherwise the start of a sentence is missed.
3. Read each hit as a sentence and correct the false ones. Look above all at lists of causes, steps or parts, at numbers, at diagrams and the model, at start files, and at accepted decisions that describe how it is done.
4. A new state, setting, column or cause needs a sentence that says what it is for. A generated table is not enough.
5. A requirement is met better or worse: correct `docs/requirements.md` and the quality target.
6. The same statement in another repository, above all in the documentation, becomes a ticket there.

## Commands

```bash
git diff origin/main...HEAD                      # your own sentences
git grep -niE "cancel|OrderStatus"               # old ones: documents, comments, contracts and diagrams
```

## Known mistakes

- Correcting only the page that names the changed class.
- Searching only the documents: comments, contracts and database scripts hold sentences too.
- Correcting a generated table and not the text above it.
- A correction that says too much. "A cancelled order is never paid" is false for one that was paid before.

## Check

No check reads prose. Name in the summary the words you searched for, the places you corrected, and what you could not prove.
