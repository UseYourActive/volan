# gitops

Which version of each service runs where. It is a folder of its own because machines write here all day, and because one folder answers the question "what is running?".

| Folder | What |
| --- | --- |
| `apps/<environment>/` | One file per service: the commit of its settings and the images made from it. Written by the devtools |
| `secrets/<environment>/` | Passwords, encrypted |
| `monitoring/` | OpenObserve, the collectors, and dashboards and alarms as files |
| `bootstrap/` | Argo CD itself: applied once for each cluster |

```shell
node tools/gitops/app.mjs list                # what runs where
node tools/gitops/check.mjs                   # can Argo CD use it?
```

How a service looks in Kubernetes stands with the service, in its folder `assembly-kubernetes`.

## Everyday work

| I want to | I do |
| --- | --- |
| Bring a merge to `test` | Nothing. It happens by itself |
| Bring it to production | Start "Deploy" in `volan`, also from a phone. Production gets exactly what runs in test |
| Go back | Revert the pull request that brought the version. Not the button in Argo CD: Git and the cluster would say different things |
| Change something by hand | It is undone within a minute. Change it in Git |
| Change a dashboard or an alarm | Change the file in `monitoring/base/show`. It is there at most 10 minutes after the deploy. Alarms made by hand are removed, dashboards stay |
| Add a secret | `node tools/gitops/secret.mjs set test volan-test/garage-db app-user app-password owner-user owner-password` |

The client sends errors of browsers to a door of its own at the collector (port 4319). Everything that arrives there is called `web`, whatever it says about itself, because anybody can knock at it.

Everybody can add a secret; only the cluster can read it. An old version of a secret stays in Git for ever, encrypted. When a value has become known, change it where it is used, not only here.

## A new cluster

Once for each environment, signed in to its cluster:

```shell
node tools/gitops/secret.mjs key test         # makes the key and says where to keep it
kubectl create namespace argocd
kubectl -n argocd create secret generic sops-age --from-file=key=.local/test.key
kubectl apply --server-side --force-conflicts -k bootstrap/argocd/overlays/test    # twice: the first time it does not know its own kinds yet
```

Then add the secrets `garage-db` (see above), `monitoring/openobserve-login` with `email password header`, and `monitoring/alarms` with `token` (a fine-grained token for only `volan` with only "Actions: write"; alarms start the workflow that writes the ticket); merge; and hand over to Argo CD:

```shell
kubectl apply -f bootstrap/root-test.yaml
```

A private project also needs a secret of Argo CD that lets it read the repositories, and one that lets the cluster load the images.

There is no alarm for certificates yet, because the blueprint does not make any. Add one together with the first certificate.

For a cluster on your computer none of this is needed: `node tools/local/cluster.mjs up` in `volan` does it.
