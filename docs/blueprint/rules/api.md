# Endpoints and contracts

The contract comes first: change the OpenAPI file, generate the interface for the server and the client for the tests and the frontend, then write the code.

| Rule | Why | Checked by |
| --- | --- | --- |
| A change that breaks clients needs a new version | Tests made from the same contract cannot see it | contract check of the service template |
| Paths are plural nouns; an action becomes a part of its own: `POST /orders/{id}/cancellation` | Predictable | review |
| 200 read, 201 created with `Location`, 202 accepted with an id to ask for, 204 deleted | One meaning each | endpoint tests |
| 400 unreadable or invalid, 401 not signed in, 403 not allowed, 404 not there, 409 conflict, 422 refused by a rule, 429 too often with `Retry-After`, 500 only for faults | The client can react | endpoint tests |
| One error format everywhere: `application/problem+json` with a stable `code` | One piece of code reads all errors | endpoint tests |
| Errors are turned into answers in one place (`web.error`), never in a resource | Every endpoint answers alike | architecture test |
| A resource method has a few lines: translate, call the boundary, translate | A second way in needs the same rules | review |
| Lists have pages and a largest size | Nobody asks for a million rows by accident | endpoint tests |
| A repeated `POST` with the same key does the work once | Networks repeat | endpoint tests |
| A new JSON library or version: real answers before and after are compared | Tests of the form do not see an empty field that appears | review, [how](../guides/test-suites.md#the-answer-must-not-change) |
| An entity or table row never leaves the service | The table stays free to change | architecture test |
| Webhooks: check the signature before reading, answer fast, expect every message twice | Partners repeat | endpoint tests |
