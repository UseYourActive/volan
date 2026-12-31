---
checked: 2026-12-31
---
# How to run Volan with the real sign-in

**When:** real people should sign in to the Volan on your computer · **You need:** what [the README](../../README.md#run-it-on-your-computer) names, and for Google the client id and secret of [its entry there](make-the-entry-for-google-sign-in.md)

1. Only for Google: write `.local/google.json` in the root folder **before the first start**: `{"clientId": "…", "clientSecret": "…"}`. Git ignores it. Without this file a page plays Google, where you choose a made-up person and need no password
2. Start: `node tools/local/cluster.mjs up --sign-in keycloak`. It ends with "Everything runs"
3. Invite yourself, in the folder `gitops`: `node tools/sign-in/invite.mjs add name@example.com`. [More about inviting](invite-somebody.md). The made-up people have the addresses `anna@example.com`, `ben@example.com` and `sam@example.com`
4. Open http://127.0.0.1:8000/app/ and sign in

The choice is remembered: from now on `node tools/local/cluster.mjs up` is enough. Back to the sign-in without a password: `up --sign-in played`; Keycloak's database stays for the next change. The two sign-ins know the same person under different numbers, so after a change the list of cars is another one, at first empty. Nothing is lost: the cars are there again when you change back.

**It worked when:** the client shows your name and lets you add a car.

With the page that plays Google a browser can check it too. Invite Anna and Ben, then in `web`: `BASE_URL=http://127.0.0.1:8000 npx playwright test --grep @people --workers=1`, and the same with `@project` a minute later, because the gateway allows 300 requests a minute.

## What stays, and what does not

| What you do | People and cars |
| --- | --- |
| `up` again, a restart of the computer, or `docker stop k3d-volan-serverlb k3d-volan-server-0`, and then `up` | Stay |
| `node tools/local/cluster.mjs down` | **Gone, all of them**, with the key of Keycloak and the choice of the sign-in. There is no backup yet |

Values in `.local/google.json` that come or change after the first start change nothing, and `up` says so. Until a script brings them to a Keycloak that is there, they need a new database: `down`, then step 2. This deletes the cars too.

**If it did not:**

- "This cluster is from before its database had a disk that stays": it was made by an older version. `down` removes it with its cars, then start again
- "Your account is already linked": the same person signed in for the first time in two browsers at the same moment. Try again
- `token`, `fill` and `test` need the played sign-in, because they sign tokens with a key that only it knows
- "You cannot get into Volan with this account": the person is [not invited](invite-somebody.md), or with another address
- With another `LOCAL_PORT`, `invite.mjs` needs `SIGN_IN_ADDRESS` (`http://127.0.0.1:` and the port plus 4) and `INVITE_CLIENT_SECRET` from the secret `sign-in-invitations`. The entry at Google must allow the same address
- Anything else: `node tools/local/cluster.mjs status` says what does not run and why
