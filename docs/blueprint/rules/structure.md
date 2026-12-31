# Structure

## A project is a group of services

Two layouts, with the same parts and the same code:

| Layout | For | How it looks |
| --- | --- | --- |
| **One repository** (default) | One person or a small team | `services/<name>/`, `web/`, `commons/`, `test-data-generator/`, `gitops/`, `iac/`, `feature-flags/`, `api-gateway/`; the agents and the documents of the project stand at the top |
| **A repository for each part** | Several teams, or parts that not everybody may read | `<project>-<service>` |

The borders are the same in both: a service never uses code of another one, has its own data and image, and is deployed by itself. So a folder can become a repository later.

| Service | What it holds | Why it is separate |
| --- | --- | --- |
| `iac` | Terraform; a state of its own per module and environment | It is applied, not deployed, and a mistake can delete data |
| `gitops` | Which version of each service runs where | Machines write here; one folder answers what is running |
| `devtools` | Orchestrator, health page, local environment, helper scripts | Used by all services |
| `documentation` | Architecture, decisions, requirements and epics of the whole project | Belongs to no single service |
| `commons` | Shared errors, logging, security, architecture rules | Used by all Java services, with its own versions |
| `feature-flags` | Which feature is on, per service and environment | A switch does not wait for a release |
| `test-data-generator` | Realistic test data | Used by the tests of every service |
| `api-gateway` | Routes and sign-in at the edge | One address leads to several services |
| `web` | Angular frontend | One client for all services |
| business services | The business logic | Each has its own data and releases |

A README says in its first sentence why the part is separate.

## Modules of a business service

`app` · `api-management` (contracts) · `db-migration` · `assembly-kubernetes` · `test-base` · `api-<name>-v<n>-test` · `system-integration-test` · `load-test` · `localdeployment` · `docs`

Something is a module when another module needs it, when it has a build of its own, or when it guards a border the compiler should watch. Otherwise it is a package or a folder.

## Packages inside `app`

Layer first, then the feature, then boundary, control, entity.

```text
com.example.orders
├── api                   ways in: order.v1.boundary, messaging.payment, error
├── bm                    business modules, one folder per feature
│   └── order
│       ├── boundary      OrderBF: the only door into the feature
│       ├── control       OrderPricingBA, OrderAccessBA: one class per step or rule, database access
│       └── entity        OrderBE, OrderRequestDO: the data of this feature
├── integration           ways out, one folder per outside system
│   └── payment           boundary (PaymentESI), control, entity, exceptions
├── web                   for every request: security, logging, metrics, health, errors
└── utils                 only what two features use
```

| Question about a new class | Where it goes |
| --- | --- |
| Does somebody outside call us through it? | `api.<name>.v<n>.boundary`; a queue is a way in too |
| Does it talk to an outside system? | `integration.<system>` |
| Does it put the steps of a use case in order? | `bm.<feature>.boundary` |
| Is it one step, one rule or one table access? | `bm.<feature>.control` |
| Is it only data? | `bm.<feature>.entity` |
| Is it technical and for every request? | `web.<topic>` |

## The name says the role

Whoever reads a name in a list, a test or an error knows what the class does and where it stands. A class for which no ending fits usually does two things.

| Ending | Stands for | Where | What it does |
| --- | --- | --- | --- |
| `Resource` | A way in over REST | `api…boundary` | Translates between HTTP and the feature, decides nothing |
| `Subscriber` | A way in from a queue | `api…boundary` | Turns a message into a call of a `BF` |
| `BF` | Business facade | `bm…boundary` | The door of a feature: puts the steps of a use case in order |
| `BA` | Business activity | `…control` | One step or one rule |
| `AccessBA` | Business activity for the database | `bm…control` | The queries on the tables of the feature |
| `BE` | Business entity | `bm…entity` | What is kept in a table, with the rules about itself |
| `DO` | Data object | `…entity` | Data that has no table: a request, a page, a result |
| `ESI` | External system interface | `integration…boundary` | The only door to one outside system |
| `Client`, `Config`, `Mapper` | The call itself, settings, a translation | `…control`; a mapper also in `entity` | Without decisions |

Enums, such as `OrderStatus` and `OrderErrorCode`, and exceptions carry no ending. Generated classes keep the names of their contract or table.

## Rules

| Rule | Why | Checked by |
| --- | --- | --- |
| boundary → control → entity, never back | An outside change does not reach the rules | architecture test of the service template |
| A feature reaches another only through its boundary and its data, never in a circle | The inside stays free to change | architecture test |
| Tables stay in the feature that owns them | Otherwise every feature changes every table | architecture test |
| Generated contract classes stop in `api` | A new contract version does not touch the rules | architecture test |
| The version of a contract stands in the package | Two versions live side by side | architecture test |
| Test endpoints live in a module of their own | One wrong setting must not open them in production | architecture test |
| Every class in `bm` and every door to an outside system carries the ending of its role | A name that hides the role hides the mistake too | architecture test |
| A class above 500 lines has a written reason | It usually does two things | review |
| A package that needs its own boundary, control and entity below a feature is split off | It is a feature, or a service | review |
