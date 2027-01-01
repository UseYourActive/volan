# api-gateway

The one address of volan: it decides which paths lead to which service and turns away calls without a valid token. It is a folder of its own because it belongs to no single service.

| Folder | What |
| --- | --- |
| `routes/<feature>.json` | Which paths of a feature are open. A file for each feature, so that two changes do not meet in one |
| `routes.json` | The common limits, and the routes that belong to no feature |
| `environments.json` | Who signs the tokens in each environment |
| `keys/<environment>.pem` | The public key of the sign-in there |
| `assembly-kubernetes/` | How Kong runs. `overlays/<environment>/kong.json` is made from the files above |

```shell
node tools/gateway/build.mjs                  # makes kong.json of every environment
node --test "tools/gateway/*.test.mjs"
node tools/gateway/try.mjs                    # starts the real Kong and knocks at every door (needs Docker)
```

## A route

```json
{ "name": "car", "service": "garage", "methods": ["GET", "PUT"], "path": "/garage/v1/cars/{carId}" }
```

What is not listed does not exist for the outside: the answer is 404. `{carId}` stands for exactly one part of a path. A route also takes:

- `answerWithin`: seconds until the gateway gives up, 10 without it. More than the slowest call of the service, or people see an error while the work goes on.
- `open`: the reason why this path needs no token. Without it every path does.
- `kilobytes`: the largest body of this route, a whole number above the common limit in `limits` of `routes.json` and at most 10,240 (10 MB). Only for paths that take files or many entries at once; every other path keeps the common limit. A caller that asks first with `Expect: 100-continue`, as curl does above 1 MB, gets 417 instead of 413 when the body is between the limit of the route and 11 MB (`curl -H 'Expect:'` turns it off). Above 11 MB the answer is 413.
- `below`: also everything under this path. Only for the files of the client, which everybody may read.

## What every call gets

A request number (`X-Request-Id`), a limit per address, a largest size, and a trace. The gateway repeats no call that changes something: it cannot know whether the first one arrived.

No body gets further than 11 MB, on any path (`KONG_NGINX_HTTP_CLIENT_MAX_BODY_SIZE` in `assembly-kubernetes/base/deployment.yaml`). A body without `Content-Length` is written to the disk before the limit of its route is judged, so without this number a stranger could fill the disk. It is above the 10,240 KB a route may allow, so that the limit of the route decides about every body that is allowed somewhere. Two things follow:

- A route with a small limit can still put up to 11 MB on the disk for a moment. The volume `tmp` ends at 1 GiB: above it Kubernetes replaces this copy of the gateway, and the calls in it are lost.
- With a `Content-Length` above 11 MB the answer is 413 before path and token are looked at, also where it would be 404 or 401.

The token is checked here **and** in the service. Here it keeps strangers away from the services; roles and owners only the service can judge.

## A new environment, or a new key of the sign-in

```shell
node tools/gateway/build.mjs key test
```

It reads the public key from the sign-in named in `environments.json`. The keys that come with this repository belong to nobody: until you have done this, every token is refused.
