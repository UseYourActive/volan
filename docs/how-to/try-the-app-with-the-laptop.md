---
checked: 2026-12-31
---
# Try the app with the laptop

**When:** you want to see the Android app with the Volan that runs on your computer · **You need:** what [the README](../../README.md#run-it-on-your-computer) names, the Android tools with `adb`, and a phone with "USB debugging" or an emulator ([how](../../android/README.md#start-it-on-a-phone))

1. Start Volan: `node tools/local/cluster.mjs up`. It ends with "Everything runs"
2. Lead the phone to the laptop, again after every new connection of the phone:

   ```shell
   adb reverse tcp:8000 tcp:8000    # Volan
   adb reverse tcp:8004 tcp:8004    # its sign-in
   adb reverse tcp:8005 tcp:8005    # only with --sign-in keycloak: the page that plays Google
   ```

3. Install the test build, in the folder `android`: `./gradlew installDebug`
4. Open "Volan". The address `http://127.0.0.1:8000` is already there: press "Connect", then "Sign in", and choose a person

**It worked when:** the app shows "What ends next" and the name of the person, also after you closed it and opened it again.

Only the test build and the one for the emulator may call an address with `http`. The app of a release refuses it.

Without the whole project: `node tools/played-volan.mjs` in the folder `android` plays the server and its sign-in at the same ports. It is enough for signing in and out, and says that there are no cars.

**If it did not:**

- "The server does not answer": the phone is not led to the laptop. `adb reverse --list` has to name all of these ports
- "No Volan answers at this address": something else uses the port 8000 of the laptop
- With `--sign-in keycloak` the browser says "Client not found": this Keycloak is from before the app. `node tools/local/cluster.mjs up` gives it the client, and people and cars stay
- With `--sign-in keycloak` the page says that Volan is only for invited people: [invite the person](invite-somebody.md), close the browser and choose another account in the app
- "You were signed out because the time was over" after a restart of the laptop: the played sign-in keeps everybody only in its memory. Sign in again
