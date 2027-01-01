---
checked: 2026-12-31
---
# How to make the entry at Google for messages

**When:** once, before Google delivers messages to the Android app · **You need:** a Google account and the project from [the entry for the sign-in](make-the-entry-for-google-sign-in.md). The free plan "Spark" is enough; do not accept "Blaze" or a payment card

1. Open https://console.firebase.google.com and press "Get started by setting up a Firebase project"
2. Do not type a name. Press "Add Firebase to Google Cloud project" near the bottom and choose `volan`. Only if it is not there, name a new project `volan`
3. Switch off Gemini and Google Analytics when you are asked, and finish
4. On the page of the project press "Add app", then the sign of Android. Package name: `com.volan.app.test`, nickname: `Volan test`. Leave SHA-1 empty. Press "Register app"
5. Google now offers `google-services.json` and code for Gradle. **Volan needs neither:** the app gets these values from its server. Press "Next" until "Continue to console"
6. Do steps 4 and 5 again with `com.volan.app` and the nickname `Volan`

The key with which the server sends messages comes later; [ticket #83](https://github.com/UseYourActive/volan/issues/83) describes it. Where the values go on your computer: [send messages from the local cluster](send-messages-from-the-local-cluster.md).

**It worked when:** the page of the project says "2 apps", with these two package names.

**If it did not:** a package name cannot be changed. Remove the app under Settings → "Your apps", and add it again.
