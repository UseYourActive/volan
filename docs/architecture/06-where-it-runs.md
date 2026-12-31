# Where it runs

| Environment | Where | What for | How a version gets there |
| --- | --- | --- | --- |
| local | Your computer, a small cluster | Trying things out | `node tools/local/cluster.mjs up` in the devtools, also with what is not committed |
| the daily run | A machine of GitHub, for an hour | All services together | By itself, once a day |
| test | A cluster, when there is one | The next version | Every merge, by itself |
| prod | A cluster, when there is one | Customers | "Deploy" in the devtools, after an approval |

Every environment runs the same images and differs only in the files of its overlay. What runs is what stands in `gitops`; Argo CD makes the cluster the same within minutes. So going back is: revert the pull request there.
