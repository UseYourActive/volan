---
checked: 2026-12-31
---
# How to invite somebody

**When:** somebody should get into Volan, or not any more · **You need:** the laptop on which Volan runs [with the real sign-in](run-with-the-real-sign-in.md), and the address of the person's Google account

Run the commands in the folder `gitops`. Large and small letters make no difference.

1. Invite: `node tools/sign-in/invite.mjs add name@example.com`. It says "Invited.", and "Was invited already." when there was nothing to do
2. Tell the person yourself; Volan sends no mail. They sign in with exactly this Google account
3. See who is invited: `node tools/sign-in/invite.mjs list`. Only this command prints addresses, so do not paste its output into a ticket
4. Take it back: `node tools/sign-in/invite.mjs remove name@example.com`. The person is blocked and their sessions end, also in the app; a page that is open can go on for up to 10 minutes. Their cars stay, and `add` lets them back in to them

**It worked when:** `list` shows the address, or does not show it any more.

**If it did not:**

- "The secret sign-in-invitations is not in the local cluster": Volan does not run, or has only ever run with the played sign-in. Start it [with the real one](run-with-the-real-sign-in.md)
- "The sign-in does not let this command in (404)": Volan went back to the played sign-in, which knows no invitations. `node tools/local/cluster.mjs up --sign-in keycloak` in the root folder brings the real one back, with everybody who was invited
- The same message with another number: Keycloak has another secret than the cluster, for example because the secret `sign-in-invitations` was changed or deleted in the cluster. `node tools/local/cluster.mjs up --sign-in keycloak` in the root folder gives it the one of the cluster. A Keycloak somewhere else gets it with [`values.mjs`](../../gitops/README.md#other-values-for-a-realm-that-is-there)
- The person reads "You cannot get into Volan with this account": the page never says why. Compare the address with `list`, letter by letter; for Google `anna.b@gmail.com` and `annab@gmail.com` are one account, for Volan they are two addresses. When it was only the wrong account, "Back to Volan" on that page and then "Choose another account" let the person take the right one
- For another Keycloak than the one of the laptop, set `SIGN_IN_ADDRESS` and `INVITE_CLIENT_SECRET`
