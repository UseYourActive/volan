# Playbook: a REST endpoint

Open this when a ticket adds or changes an operation. The contract comes first: the interface, the classes of requests and answers, and the client of the web frontend are generated from it. The rules are in [api](../../../../docs/blueprint/rules/api.md).

## Steps

1. Change `api-management/offered/garage-v1/openapi.yaml`: path, `operationId`, every answer with its schema, and every error with its code. Only add to a version that others already use; the check "contracts" refuses a break.
2. Build that module, so that the interface exists, and read the generated signature.
3. Implement it in `app/src/main/java/com/volan/garage/api/garage/v1/boundary/CarResource.java`. The resource translates and checks access; the work is in the `BF` of `bm`.
4. An expected failure gets a value in the error codes of its feature, such as `CarErrorCode`. Texts for people are made by the client, not here.
5. Tests: in `CarResourceTest` the success, each error of the contract, a stranger and somebody without the role; in `api-garage-v1-test` one call from outside.
6. After **every** change of the contract, renew its copies in all parts: `node tools/local/repositories.mjs contracts` in the root folder. The check "copies" refuses an old one. In the same pull request, change the parts that use what changed, and give each new error code its sentence in the app, in `android/app/src/main/kotlin/com/volan/app/api/Sentences.kt`.

## Commands

```bash
mvn -B -ntp package -pl api-management             # generates the interface
mvn -B -ntp verify -pl app -am -Dtest=CarResourceTest -Dsurefire.failIfNoSpecifiedTests=false
```

## Known mistakes

- Writing the class first and the contract after. They then differ, and nobody notices before the client does.
- Annotations of the framework on a method of a generated interface. Some are ignored without a word; see the lesson "annotation on the class was ignored".
- Leaving out `required` in a schema: every field becomes optional for the client.
- A new tag with paths below those of another one: the generated interface of the other changes its `@Path`, and its resource has to follow. See the lesson "new tag moved the path of another".
- An endpoint without a test for a stranger.

## Check

`node tools/checks/quick.mjs`, then start the service and call the endpoint once with `curl`.
