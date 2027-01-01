# Changelog

What changed for the people who use it, newest first. A new section with a version is released by itself after the merge (`release.yml`).

## [Unreleased]

## [0.2.0] - 2027-01-01

The papers, the fuel and the expenses of a car are in Volan now, and the Android app has its first real pages.

**In the browser**
- Papers: insurance, inspection, vignette and tax of each car, with the days until they end. Add, renew, change and delete them, and look at earlier ones
- Fuel: note a fill and see the consumption, or why it cannot be calculated. An amount can be written with a comma or a point
- Expenses: note a repair, parking, a fine and more, with the sum of each month. The service history shows only maintenance, repairs and tyres
- You stay signed in when you use Volan for longer than the sign-in lasted before, also after the computer or the phone slept for a while
- A new look, a menu at the left of a wide window and at the bottom of a phone, and a page of its own for signing in
- The name of a field says when it may stay empty

**On an Android phone**
- Sign in through the browser of the phone, and stay signed in
- What ends next over all your cars, the list of your cars, and a page for each car
- Without a connection the app shows what it read last, and says when that was
- Adding and changing something still needs the browser

**Repaired, for safety**
- The mail address of a blocked person no longer gets into the log of the sign-in
- A line break in an address or a name can no longer start a false line in the record of who did what
- An upload that does not say how large it is ends at 11 MB

**When you update**
- On your own computer: load the new version of the project and run `node tools/local/cluster.mjs up`. Your cars stay. Do not use `down` before it, because that deletes them
- In a cluster of your own with Keycloak: add the secret `sign-in-trips`, and run `values.mjs` once. Without that nobody can sign in to the app. [The steps](https://github.com/UseYourActive/volan/blob/main/gitops/README.md#other-values-for-a-realm-that-is-there)

**Good to know**
- The app of this release only connects to an address with `https`. For the Volan on your own computer, [use the test build](https://github.com/UseYourActive/volan/blob/main/docs/how-to/try-the-app-with-the-laptop.md). There is no public address yet
- Signing out of the app removes everything from the phone, but does not yet end its session at the sign-in. When a phone is lost, run `invite.mjs remove` for the person and then invite them again

## [0.1.0] - 2026-12-31

The first release. It shows that a signed app reaches a phone and can be updated there; the pages of the app follow.

**In the browser**
- Sign in, for invited people only. It is made for Google; so far it was tried with a page that plays Google
- Your cars: add one, change it, archive it and bring it back
- English and Bulgarian, light and dark
- Put Volan on the home screen of a phone

**On an Android phone**
- The signed app, from Android 12 on. So far it opens and shows its name

Volan runs on your own computer for now. There is no public address yet.
