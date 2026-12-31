# commons

What every Java service of volan shares. It holds what would be wrong if two services did it differently, and nothing about the business.

| Module | What |
| --- | --- |
| `parent` | Versions and build rules |
| `core` | One form for every error, request numbers from service to service, audit log, clock |
| `messaging` | Events that are saved with the data, sent in order and handled once |
| `flags` | Whether a feature is on, from a file that can change while the service runs |
| `sign-in` | The check of tokens: while the keys of the sign-in cannot be fetched, a call gets 503 quickly and not 401 |
| `test-support` | The architecture rules, and sign-in for tests |

## Work on it

```shell
mvn install     # builds and tests it, and services on this computer can use it (needs Docker)
```

## After a change

Nothing is released: the services are always built with what stands here, and the pipeline builds and tests all of them again. The version number never changes.
