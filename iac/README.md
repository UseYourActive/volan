# iac

What volan needs from AWS, as Terraform. It is a folder of its own because it is applied, not deployed, and a mistake in here can delete data.

| Folder | What |
| --- | --- |
| `modules/` | What exists: how a topic, a queue or a role looks |
| `modules/messaging/` | Who tells whom: the topics and queues of all services. The file you change most |
| `environments/<environment>/<module>/` | Where it exists. Each has a state of its own, so a mistake in test cannot reach production |
| `tools/iac/` | Terraform in a container, checks, and plans in plain words |

```shell
node tools/iac/terraform.mjs fmt              # the usual form
node tools/iac/terraform.mjs validate         # every environment fits its modules
node tools/iac/terraform.mjs test             # the modules, without AWS
node tools/iac/check.mjs                      # no state points to another environment
```

Only Docker and Node are needed. The local cluster of `volan` applies `environments/local` to an AWS on your computer.

## The real cloud

Volan does not use the real AWS; only `environments/local` is applied, by the local cluster. From step 3 on everything is to run on one free server ([decision 0006](../docs/decisions/0006-one-free-server.md)). That server is not described in here yet. What follows is how the parts for AWS would be started.

It costs money, so it starts only when you say so: as long as the variables below are missing, the pipeline "Cloud" does nothing.

1. Sign in on your computer to the new account, one account per environment.
2. The first state cannot live in a bucket that does not exist yet:

   ```shell
   node tools/iac/first-time.mjs test
   ```

   It makes the bucket and the two roles of the pipeline, and moves its own state into the bucket.
3. Add the variable `AWS_ACCOUNT_TEST` with the number of the account (Settings → Secrets and variables → Actions). The next merge that changes `environments/`, `modules/` or `tools/iac/` applies the rest.
4. Copy the outputs `topics` and `queues` into `settings.env` of the services.

The same with `prod` and `AWS_ACCOUNT_PROD`. There every change waits for your approval, and is refused when it is no longer what you saw.

The cluster and the database of the real cloud are not in here yet. They are the expensive part and belong to the decision to go there. Until then the whole project runs on GitHub and on your computer.
