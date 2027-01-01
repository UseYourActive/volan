---
checked: 2027-01-01
---
# How to install the app

**When:** Volan should get onto an Android phone, or there is a newer version · **You need:** a phone with Android 12 or newer, and a Volan whose address begins with `https://`

**Before you install:** the app of a release connects only to an address with `https`. The Volan on your own computer has the address `http://127.0.0.1:8000`, which this app refuses. For that one, [use the test build](try-the-app-with-the-laptop.md) instead. Volan has no public address yet.

1. On the phone, open [the newest release](https://github.com/UseYourActive/volan/releases/latest) and tap `volan-1.2.3.apk`, with the number of that release. The browser loads the file
2. Open the file. The first time, Android asks whether the browser may install apps: allow it, and go back
3. Tap "Install", or "Update" when Volan is already there. An update keeps the data of the app; do not remove the old version first, because that deletes them
4. Take the permission back from the browser: Settings → Apps → the browser → "Install unknown apps"

To be sure that the file comes from this project, [check its origin](../../android/README.md#install-a-release) on a computer before you open it.

**It worked when:** the phone shows "Volan" among its apps, and it opens. At the first start it asks for the address of your Volan, which begins with `https://`.

**If it did not:**

- The release has no file that ends in `.apk`: the key that signs it was missing, or a job failed. The newest run of [Release](https://github.com/UseYourActive/volan/actions/workflows/release.yml) says which. When that is repaired, start it by hand with "Run workflow"; it adds the app to the newest release
- "App not installed" on an update: the installed Volan was signed with another key, or it is newer than the file. Compare the version under Settings → Apps → Volan. Do not remove the app only to get past this message, and check the origin of the file first
- The phone calls the file damaged: load it again
- The app says "The address must begin with https://, so that nobody can read along.": the address you entered begins with `http://`. When your Volan can also be opened with `https://` in the browser, enter that address. When it cannot, as the one on your own computer, [use the test build](try-the-app-with-the-laptop.md)
