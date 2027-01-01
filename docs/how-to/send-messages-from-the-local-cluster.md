---
checked: 2027-01-01
---
# How to send messages of Google from the local cluster

**When:** the Volan on your computer should wake phones · **You need:** [the entry at Google](make-the-entry-for-google-messages.md) and the key of a service account that may send messages. How to get that key comes with [ticket #83](https://github.com/UseYourActive/volan/issues/83)

1. Write `.local/firebase.json` in the root folder. Git ignores it. `key` holds the whole content of the file that Google made for the service account, unchanged:

   ```json
   {
     "projectId": "…",
     "applicationId": "…",
     "apiKey": "…",
     "senderId": "…",
     "key": { "type": "service_account", "project_id": "…", "client_email": "…", "token_uri": "…", "private_key": "…" }
   }
   ```

   The first four are public: each app gets them from the service. **Whoever has `key` can write to every phone that Volan knows:** never send it to anybody, and never put it into a ticket
2. `node tools/local/cluster.mjs up`

Another file, or none, counts from the next `up` on. Without the file the service starts as well, makes reminders and tells no phone.

| In the file | In the service | In the console of Firebase, under the settings of the project |
| --- | --- | --- |
| `projectId` | `FIREBASE_PROJECT_ID` | "Project ID" |
| `applicationId` | `FIREBASE_APPLICATION_ID` | "App ID" of the Android app |
| `apiKey` | `FIREBASE_API_KEY` | "Web API key", or `current_key` in `google-services.json` |
| `senderId` | `FIREBASE_SENDER_ID` | "Sender ID" under "Cloud Messaging" |
| `key` | The file `/etc/firebase/key.json`, from the secret `garage-firebase` | "Service accounts" |

**It worked when:** the log of `garage` no longer says "Google is not set up" at its start: `kubectl --context k3d-volan -n volan-local logs deployment/garage | grep Google`. Whether Google takes the key shows only the first message.

**If it did not:**

- "`.local/firebase.json` is not JSON", "has no …" or "belongs to another project": nothing was changed. Correct the file and run `up` again
- "Google does not let us send" in the log: the key was deleted at Google, may not send messages, or the address of a phone belongs to another project. No phone is forgotten because of that, and the service tries again for 24 hours
