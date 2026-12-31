---
checked: 2026-12-31
---
# How to make the entry at Google for the sign-in

**When:** once, before people sign in to Volan with Google · **You need:** a Google account. It is free and needs no payment card

1. Open https://console.cloud.google.com/projectcreate. Name: `volan`. Press "Create" and choose the project at the top of the page
2. Open https://console.cloud.google.com/auth/overview and press "Get started". App name: `Volan`, and your address for support. Audience: **External**; "Internal" and "Personal" let nobody else in. Your address again, accept the rules, "Create"
3. Open "Audience". Leave the status at **Testing**: publishing asks for a homepage and a privacy policy, which Volan gets with its server. Below "Test users" add your own address, and later everybody you invite (at most 100)
4. Open "Clients", "Create client". Type: **Web application**. Name: `volan-laptop`. If it asks whether the client is for an agent, leave that empty
5. Below "Authorized redirect URIs" add exactly `http://127.0.0.1:8004/realms/volan/broker/google/endpoint`. Leave the JavaScript origins empty. Press "Create"
6. The window shows a client ID and a client secret. **The secret is shown only this once.** Keep both in your password manager, never in a ticket, a comment or a chat
7. On the computer, write them into `.local/google.json` in the root folder of the project: `{"clientId": "…", "clientSecret": "…"}`
8. Go on with [Run Volan with the real sign-in](run-with-the-real-sign-in.md)

**It worked when:** `git status` does not show the file, and "Sign in" leads to Google.

**If it did not:**

- `redirect_uri_mismatch`: compare the address of step 5 letter by letter. A change at Google can take some minutes
- "Access blocked": the person is not among the test users of step 3
- "Publish app" is grey or asks for pages: that is expected. Stay on Testing
