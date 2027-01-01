# gitops

Which version of each service runs where. It is a folder of its own because machines write here all day, and because one folder answers the question "what is running?".

| Folder | What |
| --- | --- |
| `apps/<environment>/` | One file per service: the commit of its settings and the images made from it. Written by the devtools |
| `secrets/<environment>/` | Passwords, encrypted |
| `monitoring/` | OpenObserve, the collectors, and dashboards and alarms as files |
| `sign-in/` | Keycloak: how it runs, and the realm `volan` as a file |
| `bootstrap/` | Argo CD itself: applied once for each cluster |

```shell
node tools/gitops/app.mjs list                # what runs where
node tools/gitops/check.mjs                   # can Argo CD use it?
node tools/sign-in/try.mjs                    # does the real Keycloak let in the right people, with the right tokens? Needs Docker
node tools/sign-in/invite.mjs list            # who may come in; add and remove change it
node tools/sign-in/values.mjs                 # other values for a realm that is there; it needs some in the environment, see below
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

`garage-firebase` with `key.json`, the key for the messages of Google, goes together with the four `FIREBASE_` settings in the overlay of `garage`: with only some of the five the service does not start. No environment has it yet.

Everybody can add a secret; only the cluster can read it. An old version of a secret stays in Git for ever, encrypted. When a value has become known, change it where it is used, not only here.

## The sign-in

`sign-in/base` holds Keycloak and the realm, `sign-in/overlays/<environment>` its addresses. Only `local` exists so far; `node tools/local/cluster.mjs up --sign-in keycloak` starts it and makes its database and secrets ([how](../docs/how-to/run-with-the-real-sign-in.md)). It needs an empty database with a user of its own, and these secrets in its namespace:

| Secret | Values | Without it |
| --- | --- | --- |
| `sign-in-db` | `user password` | It does not start |
| `sign-in-google` | `client-id client-secret` | It runs and offers no Google, so nobody can sign in |
| `sign-in-invitations` | `client-secret`, made by chance | It runs, and `invite.mjs` is not let in |
| `sign-in-trips` | `client-secret`, made by chance | It runs, and the service `trips` gets no token, so it cannot read events |

All but the first are read when the realm is made. A value that comes later or changes reaches the realm with [`values.mjs`](#other-values-for-a-realm-that-is-there); the database and its people stay.

- In the realm `volan` nobody has a password, and no page asks for one. Keycloak's own realm `master` is at the same address and has a page with a password for administrators; there is no administrator, so nobody gets in there. People come from Google, and the sign-in leads straight there.
- Signing in makes nobody. The first time, the flow `invited` looks for somebody in the realm with the address that Google has confirmed, and links the two; from then on the number at Google counts. Everybody else reads the same page, whatever the reason is.
- That page belongs to Keycloak. It speaks the language that the client asks for with `ui_locales`, English or Bulgarian; the texts are in `localizationTexts` of the realm file, and what is missing there in Bulgarian appears in English. Its link "Back to Volan" is the `baseUrl` of `web` and leads to `/signed-in?error=sign_in_ended`, where the client offers another account. The same link stands on the page for a sign-in that was cancelled at Google or ran out, so the client cannot know the reason.
- `invite.mjs` puts people into the realm: [how to invite somebody](../docs/how-to/invite-somebody.md). It uses the client `invitations`, which may look after people and do nothing else.
- Keycloak logs every refused sign-in. It names the number at the provider and not the address, because of two mappers in the realm file and of `KC_LOG_LEVEL` in `settings.env`. That setting keeps only the errors of the logger `org.keycloak.services`, which would write the address of a blocked person into a warning. It also hides the other messages of this logger below ERROR, such as those about the start and the import of the realm. The refusal itself comes from `org.keycloak.events`, with its reason.
- `web` and `android` are [the two clients of ours for people](#the-two-clients-for-people), and [`trips` the only one for a service](#a-service-that-reads-events). The clients that Keycloak makes itself are still there, and `account`, `account-console` and `security-admin-console` can be used to sign in; only `admin-cli` is switched off. Their tokens do not have the audience `volan`. The access token of both has the number of the person (`sub`), the audience `volan` and the role `member`, no name and no mail address, and ends after 10 minutes.
- `try.mjs` lets `login.mjs` of the client play Google, invites people with `invite.mjs`, checks who gets in and with which token, and what everybody else reads, starts Keycloak a second time with the same database, changes the values with `values.mjs` to those of Google and back, gives the clients `trips` and `android` to a realm that was made before them, and removes everything.
- The realm file is read only when the database has no realm yet: [why, and what that means for a change](docs/decisions/0003-the-realm-is-made-at-the-first-start.md).

### The two clients for people

| | `web` | `android` |
| --- | --- | --- |
| How it signs in | Code with PKCE (S256), no secret | The same |
| Comes back to | `/signed-in` of the client | `com.volan.app:/signed-in`; the test build `com.volan.app.test:/signed-in`, only where `ANDROID_TEST_RETURN` is set, which is `local` |
| Access token | 10 minutes | 10 minutes, with the same `sub`, audience and role |
| Stays signed in | 30 minutes without use, at most 10 hours; both are defaults of Keycloak | 60 days without use, with no other end (`offline_access`) |
| `offline_access` | Refused | Allowed |
| Page for somebody who is refused | Has the link "Back to Volan" | Has no link, because Keycloak takes only a web address as `baseUrl`: the person closes the browser |

- **A refresh token works once**, and each refresh gives a new one. When an old one is used again, Keycloak refuses it and ends the session, so the newest one stops working too. Keycloak has this setting only for the whole realm, so it holds for `web` as well.
- `invite.mjs remove` ends the sessions of both, and an old refresh token stays refused when the person is invited again. Another kind of provider ends them too.
- Signing out in the browser does not end the lasting session of the app at Keycloak. "Sign out" in the app does: it gives the refresh token back (`/revoke`) before it opens the same page, so a copy of the token stops working too, and other phones of the person stay signed in. Without a connection it cannot: the app then says that the person is signed out only on this phone, and the session ends after 60 days without use, when a used token is used again, or with `remove`.
- For `offline_access` Keycloak needs a role of the same name. A mapper of `android` keeps it out of the access token.

### A service that reads events

A service that reads the events of other services has a client of its own in the realm. With its secret it gets a token (`client_credentials`) with the audience `volan`, a `sub` and only the role `events-reader`, which ends after 10 minutes. The role opens the events and nothing else, Keycloak's interface for administrators answers 401, and no person has the role: even when somebody gives it to one by hand, `web` does not put it into the token. `trips` is the first of these clients. Each reader has its own, so that one can be shut out alone.

A further reader needs, each time like `trips`:

1. In the realm file its client, its line in `scopeMappings` and its service account in `users`
2. A variable for its secret in `sign-in.yaml`, from an optional secret `sign-in-<service>`, and its switch in `start.sh`
3. In `values.mjs` the variable in `NAMES`, and in `readers` of `valuesOf`: a realm that is there gets the client from there
4. For the local cluster the secret in `keycloakSecrets` and `markOf` of `tools/local/plan.mjs`, and in `keycloak` and `handOver` of `cluster.mjs`
5. A line in both tables of this page, and the tests

### Other values for a realm that is there

`values.mjs` gives the realm the values of Google and the secrets of `invitations` and `trips`. When the client `trips` or its role is missing, it makes them as the realm file has them; nobody has to sign in again because of that. The client `android`, and how long people stay signed in, become as the realm file has them. Everybody keeps their number (`sub`), role and state, so their cars stay theirs. On your computer `cluster.mjs up` [does all of this by itself](../docs/how-to/run-with-the-real-sign-in.md#google-later-or-other-values); for another cluster:

1. Put the new values into the secrets of the table above as well: a new database would read them there
2. Make a temporary administrator, in a second container with the image, the settings and the database of Keycloak, while Keycloak runs. Id and secret are made by chance for this one time: `kc.sh bootstrap-admin service --no-prompt --client-id <id> --client-secret:env=<name of the variable>`. `bootstrap` in `try.mjs` shows the whole command
3. Run `node tools/sign-in/values.mjs` with these values in the environment, never as arguments:

| Variable | What |
| --- | --- |
| `SIGN_IN_ADDRESS` | The address of Keycloak |
| `ADMIN_CLIENT_ID`, `ADMIN_CLIENT_SECRET` | The temporary administrator |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The values of Google |
| `INVITE_CLIENT_SECRET` | The secret of `invitations` |
| `TRIPS_CLIENT_SECRET` | The secret of `trips` |
| `ANDROID_TEST_RETURN` | Only for `local`: where the test build of the app comes back to. Without it only the release can sign in |

- All but the last are needed. When one is missing, the script changes nothing, and the temporary administrator is still there for the next try.
- Otherwise it deletes the temporary administrator at the end, also after an error. When it says that one may still be there, or was stopped in the middle, run it again with the same values. It can be repeated as often as needed: it does what is missing.
- Another client id or secret for the same kind of provider changes nothing for the people. From the played provider to Google, or back, Keycloak needs a new provider: everybody has to sign in again, and is recognised by the address, as at the first time.
- The way back is the same script with the values from before.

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
