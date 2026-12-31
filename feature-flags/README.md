# feature-flags

Which feature is on, for each service and environment. It is a folder of its own because a switch must not wait for the release of a service.

| Folder | What |
| --- | --- |
| `flags/<service>.json` | The flags. The only files you change |
| `overlays/<environment>/` | Made from them: the files Kubernetes gives to the services |
| `docs/flags.md` | Made from them: the list for people |

## A flag

```json
"reminders": {
  "purpose": "Volan reminds before a paper of a car ends. Off only when it reminds of the wrong things",
  "ticket": "volan#46",
  "kind": "permanent",
  "on": ["local", "test", "prod"]
}
```

`kind` is `permanent` for a switch you keep for emergencies, or `temporary` for a feature on its way to everybody. A temporary flag also has `until`, a date. From two weeks before it, the devtools open a ticket to remove it.

This one is made up: no service has a flag now. A service without flags keeps its file with `{}`.

After a change:

```shell
node tools/flags/build.mjs                    # makes the other files
node --test "tools/flags/*.test.mjs"
```

## What happens after the merge

`test` gets the change by itself, like a new version of a service: "Deploy to test" looks every half an hour for a version of `main` with green checks. `prod` gets it when somebody starts "Deploy" in `volan`, as for a service. The running service notices the new file by itself: nothing is restarted.

## Removing a flag

First the code, then the flag. The other way round the service would ask for a flag nobody knows and use the safe value in its code, which may be the old way.
