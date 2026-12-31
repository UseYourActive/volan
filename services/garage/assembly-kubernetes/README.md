# Kubernetes

`base/` is the same everywhere, `overlays/<environment>/` holds the differences. `local` is the cluster on your computer, started by `volan`. Look at the result with `kubectl kustomize assembly-kubernetes/overlays/test`.

- The images carry the names `app` and `db-migration`; the folder `gitops` puts the real address and version there, for both the same.
- Settings are in `settings.env` of each environment. The build checks that every setting of the service is there.
- `garage-db` is a Secret with `app-user`, `app-password`, `owner-user` and `owner-password`. It comes from the folder `gitops`, encrypted.
- `garage-flags` is a ConfigMap from the folder `feature-flags`. The service starts without it.
- `smoke-test` runs after each deploy. When it fails, Argo CD shows the deploy as failed.
- The tables change first: `db-migration` runs as a job before the new version starts, and stops the deploy when it fails.
