# Where it runs

| Environment | Where | What for | How a version gets there |
| --- | --- | --- | --- |
| local | Your computer, a small cluster | Trying things out | `node tools/local/cluster.mjs up` in the devtools, also with what is not committed |
| the daily run | A machine of GitHub, for an hour | All services together | By itself, once a day |
| test | A cluster, when there is one | The next version | Every merge, by itself |
| prod | A cluster, when there is one | Customers | "Deploy" in the devtools, after an approval |

Every environment runs the same images and differs only in the files of its overlay. What runs is what stands in `gitops`; Argo CD makes the cluster the same within minutes. So going back is: revert the pull request there.

## Your computer

Until step 3 of the [goals](01-goals.md) this is the only place where Volan runs ([why](../decisions/0006-one-free-server.md)). `cluster.mjs` makes copies of the folders, writes into them what only this computer has, and lets Argo CD read them. The repository itself does not change.

| | Without an option | `up --sign-in keycloak` |
| --- | --- | --- |
| Who signs in | Whoever chooses a made-up person | Only invited people |
| At http://127.0.0.1:8004 | `login.mjs` of the client | Keycloak from `gitops/sign-in`, with a database of its own in the same PostgreSQL |
| Who confirms the person | Nobody | Google with the values in `.local/google.json`; without them `login.mjs`, at port 8005 |
| Key the gateway knows | The one in `.local/cluster` | The one Keycloak made at its first start |

With `.local/firebase.json` the cluster also [wakes phones through Google](../how-to/send-messages-from-the-local-cluster.md), whoever plays the sign-in.

The gateway knows one key and one issuer at a time, so a token of the other sign-in is refused. PostgreSQL has a disk that stays when its pod goes and when the cluster stops; `down` deletes it. There is no backup yet. Other values in `.local/google.json` reach Keycloak with the next `up`, and people and cars stay. The steps: [run Volan with the real sign-in](../how-to/run-with-the-real-sign-in.md).

## How the app reaches a phone

The Android app runs in none of these places. It is a file in each release on GitHub, and the person [installs it](../how-to/install-the-app.md):

1. A new version in `CHANGELOG.md` becomes a tag and a release (`release.yml`)
2. One job builds the app from that tag, without a key
3. Another one signs it with the key from the environment `release` ([made by the owner](../how-to/make-the-key-of-the-app.md)), checks the fingerprint, and attaches `volan-1.2.3.apk`, its checksum and a proof of origin. It runs no Gradle
4. The phone installs it over the version before, because both have the same key and the number is higher

Without the key the release is made all the same, only without the app, and the run says so. Starting `release.yml` by hand attaches the app later. An attached app is never replaced, and Android refuses an older version over a newer one. So going back is: a new version with the old behaviour.
