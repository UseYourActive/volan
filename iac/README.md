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

It costs money, so it starts only when you say so: as long as the variables below are missing, the pipeline "Cloud" does nothing.

1. Sign in on your computer to the new account, one account per environment.
2. The first state cannot live in a bucket that does not exist yet:

   ```shell
   node tools/iac/first-time.mjs test
   ```

   It makes the bucket and the two roles of the pipeline, and moves its own state into the bucket.
3. Add the variable `AWS_ACCOUNT_TEST` with the number of the account (Settings → Secrets and variables → Actions). The next merge applies the rest.
4. Copy the outputs `topics` and `queues` into `settings.env` of the services.

The same with `prod` and `AWS_ACCOUNT_PROD`. There every change waits for your approval, and is refused when it is no longer what you saw.

The cluster and the database of the real cloud are not in here yet. They are the expensive part and belong to the decision to go there. Until then the whole project runs on GitHub and on your computer.
