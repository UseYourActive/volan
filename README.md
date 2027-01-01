# Volan

Volan is one place for your cars: papers and costs, map and trips, navigation, alerts, and later the phone as a key. It is for its owner and the people they invite, on an Android phone, in the browser and on an iPhone.

**State:** the start. What it can do today and what comes later: [all features on one page](docs/features.md). The order: [goals](docs/architecture/01-goals.md).

Everything of the project is in this repository: services, client, deployment, documents, and the agents that work on it. [Why](docs/decisions/0001-everything-in-one-repository.md)

| Folder | What |
| --- | --- |
| [`services/`](services) | The business services, one folder each |
| [`web/`](web/README.md) | The client in the browser |
| [`android/`](android/README.md) | The Android app: what ends next and the cars, also without a connection; adding, changing and archiving a car |
| [`commons/`](commons/README.md), [`test-data-generator/`](test-data-generator/README.md) | What all services share, for running and for testing |
| [`api-gateway/`](api-gateway/README.md) | Which path leads to which service |
| [`feature-flags/`](feature-flags/README.md) | What is switched on |
| [`gitops/`](gitops/README.md) | Which version runs where, monitoring and alarms |
| [`iac/`](iac/README.md) | The cloud, as text |
| [`docs/`](docs/index.md) | Architecture, use cases, decisions, lessons; also a site |
| `agents/`, `tools/` | The agents and their rules, and all scripts: [how they work](docs/agents.md) |

## Run it on your computer

It needs Docker with about 5 GB of free memory and 15 GB of free disk (on Windows Docker's file grows and never gives space back while it runs: keep it on the largest disk), kubectl, Java 25, Maven and Node 24.15 or newer.

```shell
node tools/local/cluster.mjs up         # everything, in a small Kubernetes; again after every change
node tools/local/cluster.mjs fill 200   # made-up cars; the member with the most is called anna
node tools/local/cluster.mjs test       # the tests of all services through the gateway, and of the client in a browser
node tools/local/cluster.mjs status     # what runs, and why something does not
node tools/local/cluster.mjs down       # removes it with its data: every car and every person
```

Then open http://127.0.0.1:8000 and sign in as Anna; there is no password. With `up --sign-in keycloak` only invited people get in, with Google or a page that plays it, and `up` remembers that: [how to run Volan with the real sign-in](docs/how-to/run-with-the-real-sign-in.md).

Another program uses port 8000 to 8005? `LOCAL_PORT=9000`. To work on one part only, see its README.

## Change it

```shell
mvn install                             # all Java parts, in the right order
node tools/checks/quick.mjs             # checks, builds and tests only what you changed
```

Or let the agents do it: Issues → New issue → "Idea". One sentence is enough.

The pipeline builds only the parts that a change is about. A change of `commons` or of the test data builds every service.

## Bring a version to production

Actions → Deploy → Run workflow, with the name of a service or `all`. Production gets exactly what runs in `test`. Every version reaches `test` by itself.

## One more service

In the folder of the blueprint: `node tools/apply.mjs --to ../volan --add payments`. It brings the code, its pipeline and its place in the build. [What is left to do](agents/playbooks/new-service.md)
