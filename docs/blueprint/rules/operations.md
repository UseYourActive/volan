# Kubernetes, cloud and deploys

Everything runs for free in the pipeline and locally first: k3d for Kubernetes, Floci for AWS. The same Terraform and manifests are used later in the real cloud.

| Rule | Why | Checked by |
| --- | --- | --- |
| Git says what runs; Argo CD makes it so. Nobody changes a cluster by hand | One place to look and to go back | review |
| Manifests live with the service, versions in `gitops` | A machine writes versions, people write manifests | review |
| A deploy pins image and configuration to the same commit | No new image with old settings | manifest tests |
| Common parts in `base`, differences per environment in `overlays` | Differences are visible | manifest tests |
| Order: tables, then secrets, then the service, then a smoke test | Each step can rely on the one before | pipeline |
| The time to stop is longer than the pause before it plus the limit of the program | Running requests finish | manifest tests |
| At least two copies in production, never all away at once | A deploy or a broken machine is not noticed | manifest tests |
| All services together are started and tested once a day | Each may be right and the whole wrong | pipeline of the devtools |
| A version is tried in `test` before production, and it is the same file | Nothing is built twice | `gitops` |
| Requests and limits for memory and processor are set | One service cannot starve another | manifest tests |
| Secrets in Git only encrypted with SOPS | Readable for nobody else | `secrets` |
| Terraform has a state of its own per module and environment | A mistake in test cannot reach production | review |
| The plan stands in the pull request; applying needs an approval in production | People see what will be deleted | pipeline |
| Code and cloud are compared every week | Changes by hand are found | pipeline |
| A temporary feature flag has an end date and a ticket | Otherwise none is ever removed | check of `feature-flags` |
| Real cloud costs need a yes from the owner first | No surprises | owner |
