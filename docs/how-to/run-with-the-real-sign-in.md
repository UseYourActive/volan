---
checked: 2026-12-31
---
# How to run Volan with the real sign-in

**When:** real people should sign in to the Volan on your computer · **You need:** what [the README](../../README.md#run-it-on-your-computer) names, and for Google the client id and secret of [its entry there](make-the-entry-for-google-sign-in.md)

1. Only for Google: write `.local/google.json` in the root folder, before the first start or [at any time later](#google-later-or-other-values): `{"clientId": "…", "clientSecret": "…"}`. Git ignores it. Without this file a page plays Google, where you choose a made-up person and need no password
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

## Google later, or other values

1. Write, change or remove `.local/google.json`
2. `node tools/local/cluster.mjs up --sign-in keycloak`. It takes about a minute longer than usual, because it gives Keycloak the values with [an administrator who is there only for this](../../gitops/docs/decisions/0003-the-realm-is-made-at-the-first-start.md)

- **Everybody has to sign in again** when the page that plays Google gives way to Google, or the other way round; `up` says so. The invitations stay, and whoever has the same address as before finds their cars again. `anna@example.com` is a made-up address, so with Google invite the real ones
- `up` does the same by itself, without a change of `.local/google.json`, when a newer version of the project changes the client of the app or how long people stay signed in. Only when neither these nor the values changed does it leave Keycloak alone
- When `up` breaks off, run it again: it repeats this step until it has worked
- `up` cannot know whether the values are right, because it does not ask Google. Only signing in shows it:
  - A wrong client id: Google shows an error page of its own, before anybody can sign in
  - A wrong client secret: Google lets the person choose their account, and then **Keycloak** shows "Unexpected error when authenticating with identity provider"
  - In both cases correct the file and run `up` again

**If it did not:**

- "`.local/google.json` is not JSON", or has no `clientId` or `clientSecret`: nothing was changed, and the sign-in runs as before. Correct the file, or remove it for the page that plays Google
- "The sign-in got no temporary administrator": the lines below it are from Keycloak. Run `up` again
- "This cluster is from before its database had a disk that stays": it was made by an older version. `down` removes it with its cars, then start again
- "Your account is already linked": the same person signed in for the first time in two browsers at the same moment. Try again
- `token`, `fill` and `test` need the played sign-in, because they sign tokens with a key that only it knows
- "You cannot get into Volan with this account": the person is [not invited](invite-somebody.md), or with another address
- With another `LOCAL_PORT`, `invite.mjs` needs `SIGN_IN_ADDRESS` (`http://127.0.0.1:` and the port plus 4) and `INVITE_CLIENT_SECRET` from the secret `sign-in-invitations`. The entry at Google must allow the same address
- Anything else: `node tools/local/cluster.mjs status` says what does not run and why
