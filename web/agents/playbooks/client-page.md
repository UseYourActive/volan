# Playbook: a page of the client

Open this when a ticket adds or changes a page or a component. How it must look is in the [design guide](../../docs/design.md), the rules are in [frontend](../../../docs/blueprint/rules/frontend.md).

## Steps

1. Look for the call in `api-management/used`. When it is missing there but offered by the service (`api-management/offered`), renew the copies with `node tools/local/repositories.mjs contracts` in the root folder instead of copying by hand. It renews only copies that exist: a contract the client does not use yet is copied once into `api-management/used/<contract>/openapi.yaml`. When the service does not offer it, a ticket there comes first. Never call an address that no contract has.
2. `npm run gen` makes the types. A new service also gets a client in `core/api/api.ts` and a stand-in in `localdeployment/stand-ins`; the one of the garage has a file for each feature in `stand-ins/garage/`.
3. The page lives in `src/app/features/<feature>` and is loaded by a route in `<feature>.routes.ts` there, so it costs nothing for people who never open it. Copy the nearest page that exists.
4. Read with `resource`: its `params` is the question (the number in the address, the filter), so an answer that comes late for an old question is thrown away. Change something with an `async` method that switches the button off, catches the error and shows it.
5. Draw the three states: loading, empty, failed. Then the page itself.
6. Every text goes into `core/texts/en/<feature>.ts`, and with the same keys into `bg/<feature>.ts`; the compiler names what is missing. A new code of the service gets a sentence in `codes` of the same file. A new feature adds one line each to `en.ts`, `bg.ts` and `app.routes.ts`, nothing else there: so two features do not meet in one file.
7. A form for something **new** keeps what is typed (`shared/draft.ts`): the page has `draft = new Draft('car')`, with the `carId` in the name when it belongs to a car; `draft.open(form)` once the form has its first values; `<app-draft-note>` above the fields; `draft.keyFor(body)` is the `Idempotency-Key`; `draft.forget()` when it is saved. What the application fills in by itself is told to it with `draft.proposed(values)`, or it would count as typed. Copy `new-car-page.ts` and `car-form.ts`. A form that changes something existing never gets one.
8. Test the component with the answers of a server: each state, a refusal, a late answer. Find things by what a person sees, never by a CSS class.
9. Test in `e2e/` what only a real browser knows: focus, scrolling, the keyboard, history. End with `looksRight(page)` in every state.
10. Add the page and its states to `e2e/pictures.spec.ts`: an address without a picture is refused. `npm run pictures` also measures the design; repair what it refuses. Then **look at the pictures**, phone first. Go through the checks of the design guide.

## Commands

```bash
npm start                          # the page with every change at once, nothing else needed
npm run lint && npm test           # code, colours, texts, components
npm run e2e -- cars                # browser tests of one file, against the real image
```

## Example

`features/cars/car-page.ts` with its test: reads one car, archives it after a question, and keeps the page when the service refuses.

## Known mistakes

- "Nothing there" while the list still loads or after it failed.
- An effect that copies an answer into a signal: a late answer then overwrites the right one. `resource` with `params` does not have that problem.
- A field of a class that uses another field written below it: it is still empty at that moment. `Api` once sent every call without a token that way; only the test that refuses any error in the browser noticed.
- A service that sends a new code: `UNKNOWN` is shown until it has a sentence.
- A colour, a size or a text in the page. `npm run lint` names the line.
- A test that waits for a number of milliseconds. Wait for what the person sees.
- A new address outside, such as a font or a map: the browser refuses it, see `server/headers.conf`.

## Check

`node tools/checks/quick.mjs`, `npm run e2e`, and your own eyes on the pictures.
