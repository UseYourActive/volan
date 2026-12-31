# Playbook: an export or another output format

Open this when a ticket adds a file, a message or a page for printing made from data that is already there.

## Steps

1. All formats start from one model of what is shown. Extend that model instead of reading the tables a second time; otherwise the page and the file will differ.
2. The format itself is a function from the model to text or bytes, without database and server. That makes its tests small.
3. One class per format behind one interface. A failure in one must not stop the others.
4. A slow export does not run inside the request: store the wish, let a worker make the file, and show its state.
5. Use a library only for a real standard, such as calendar files or PDF. Write the reason into a decision.
6. Tests: a small example built by hand; for a standard also read the file with another program than the one that wrote it.

## Known mistakes

- Text that is not escaped. A name with `<`, `&`, a comma or a line break is enough; in tables a value that starts with `=` runs as a formula.
- Local times without a time zone. Everything moves by an hour in spring and autumn.
- A new id for the same thing at every export. Whoever imports it gets copies.
- Leaving out who may export what. An export shows no more than the page.

## Check

`node tools/checks/quick.mjs`, then open the file with the program its reader will use.
