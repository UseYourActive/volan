---
checked: 2026-12-31
---
# How to make the key that signs the Android app

**When:** once, before the first release with an app · **You need:** Java on the computer (`keytool`), a password manager, a USB stick, and the rights of the owner on GitHub

Android installs a new version over an old one only when both have the same key. Whoever loses it can never update the app again; whoever else has it can make a false update. So only the owner makes and keeps it. The key, its text and its password never go into Git, a ticket, a comment or a chat.

The commands are for PowerShell on Windows. Paste them one line at a time.

1. **Make a password.** This copies 32 random letters and digits and shows nothing:

   ```powershell
   $b = New-Object byte[] 16
   [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
   -join ($b | % { $_.ToString('x2') }) | Set-Clipboard
   ```

2. **Save it in the password manager** before you use it. In Chrome: `chrome://password-manager/passwords`, "Add", any site name such as `volan.local`, user name `volan app key`. Then look whether it is on https://passwords.google.com too; otherwise it is only on this computer
3. **Make the key.** The last line asks for the password twice and shows nothing while you paste. It must not ask for your name:

   ```powershell
   cd $HOME
   $a = "-storetype","PKCS12","-alias","volan"
   $a += "-keyalg","RSA","-keysize","4096"
   $a += "-validity","10950","-dname","CN=Volan"
   keytool -genkeypair -v -keystore volan-release.p12 $a
   ```

   It worked when it says "a validity of 10,950 days" and "Storing volan-release.p12"
4. **Keep two copies** of `volan-release.p12` outside the computer: one on a USB stick that you put away, one in a private folder of your own cloud storage. The password is not beside them
5. **Make the environment** at [Settings → Environments](https://github.com/UseYourActive/volan/settings/environments): "New environment", name `release`. Under "Deployment branches and tags" choose "Selected branches and tags" and add `main`
6. **Copy the key as text:**

   ```powershell
   $k = [IO.File]::ReadAllBytes("$HOME\volan-release.p12")
   [Convert]::ToBase64String($k) | Set-Clipboard
   ```

7. In the environment, "Add environment secret": name `ANDROID_KEYSTORE`, value: paste. Then a second one: `ANDROID_KEYSTORE_PASSWORD` with the password
8. **Read the fingerprint:** `keytool -list -v -keystore volan-release.p12`. Copy what stands after `SHA256:`, and in the environment press "Add environment variable": name `ANDROID_CERTIFICATE_SHA256`. It is no secret, because every copy of the app contains it
9. Copy any other text, so that neither the key nor the password stays in the clipboard

**It worked when:** the next release has a file that ends in `.apk`, and [the phone installs it](install-the-app.md).

**If it did not:**

- `keytool` asks "What is your first and last name?": the end of the command was lost while copying. Press Ctrl+C. Without `-validity` the key would end after 90 days
- "Alias <volan> already exists": there is a key in this folder. If a release was ever signed with it, **keep it**. Only a key that was never used may be deleted and made again
- The release has no app: the newest run of [Release](https://github.com/UseYourActive/volan/actions/workflows/release.yml) names what is missing. Repair it and press "Run workflow"
- The computer is lost: take the key from one of the copies and the password from the password manager. The secrets on GitHub cannot be read back
