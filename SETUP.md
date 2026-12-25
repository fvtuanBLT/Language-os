# Setup

Language OS is an Android app you build yourself (free) with Expo's cloud build service. No coding needed — just copy the commands. About 30–60 minutes the first time, most of it waiting for the build.

> Tiếng Việt: [HUONG-DAN-CAI-DAT.md](HUONG-DAN-CAI-DAT.md)

## What you need

- A Windows, macOS or Linux computer
- An Android phone
- [Node.js LTS](https://nodejs.org) and [Git](https://git-scm.com/downloads)
- A free [Expo account](https://expo.dev/signup)
- A free [Gemini API key](https://aistudio.google.com/apikey) (Google account)

## 1. Get the code

```bash
git clone https://github.com/fvtuanBLT/language-os.git
cd language-os
npm install
```

## 2. Connect your Expo account

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

`eas init` creates a project on your Expo account. Because this app uses a dynamic config, it can't write the ID itself — it prints the **project ID** instead (also visible on your project page at expo.dev). Create a file named `eas.local.json` next to `package.json`:

```json
{
  "owner": "your-expo-username",
  "projectId": "the-project-id-from-eas-init"
}
```

This file is git-ignored, so your account never ends up in the repo.

Then enable over-the-air updates once:

```bash
npx eas-cli@latest update:configure --platform android
```

If it tries to edit `app.json` (adding `updates` / `runtimeVersion`), revert those edits — `app.config.js` already sets them from `eas.local.json`.

## 3. Build the APK

```bash
npx eas-cli@latest build -p android --profile preview
```

Answer **yes** when asked to generate a new Android keystore. The free build queue can take from a few minutes to an hour. When it finishes you get a link and a QR code.

## 4. Install it on your phone

1. Open the link / scan the QR code on your phone and download the `.apk`.
2. Allow "Install unknown apps" for your browser when Android asks.
3. Open **Language OS**.

## 5. First run

1. **Settings** → paste your Gemini API key → tap **Check key**. You should see "✓ Key works."
2. Choose **I'm learning** and **Explain in** (your own language).
3. Go to **Talk**, tap the circle, allow the microphone, and start speaking.

Tip: with the loudspeaker, the mic is muted while the tutor talks (no echo cancellation). With headphones, turn on **Headphones mode** to interrupt the tutor any time.

## Updating the app

After changing code (or pulling new commits), push it to your installed app without reinstalling:

```bash
npx eas-cli@latest update --channel preview --platform android --environment preview --message "update"
```

(On Windows you can just run `publish.cmd`.) Fully close and reopen the app to load it.

Native changes (new native packages, `app.json`, `package.json` scripts) change the app's runtime fingerprint; then you need a new APK (step 3) instead.

## iPhone / iPad (web app, free, never expires)

No Apple developer account and no Mac needed. Works from iOS 15 (iPhone 8 included).

**Whoever set things up (computer, step 2 done):** run `publish-web.cmd`. It builds the web version, deploys it to EAS Hosting (free) and prints a `https://….expo.app` URL.

**On the iPhone / iPad:**
1. Open that URL in **Safari** (not Chrome).
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open **Language OS** from the Home Screen, not from Safari. Paste a Gemini key in **Settings** and pick languages.
4. Allow the microphone the first time you talk.

Data lives in the home-screen app on each device. iPhone and iPad don't sync; use **Back up / Restore** to move words between them. Clearing Safari's data for the site deletes them. After a new `publish-web.cmd`, close and reopen the app to get the new version.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Stuck on "Connecting…", or Check key says Gemini took too long | Your phone can't reach `generativelanguage.googleapis.com`. Try mobile data instead of Wi-Fi, set Private DNS to Automatic, turn off VPN / ad blockers, check the app is allowed to use the network. |
| "Invalid Gemini API key" | Create a new key at aistudio.google.com/apikey and paste it again. |
| Quota used up | The free tier has per-minute and daily limits. The app falls back to other free Live models automatically; otherwise wait. |
| Mic doesn't work | Phone Settings → Apps → Language OS → Permissions → Microphone → Allow. |
| Lost data after reinstalling | Data lives only on the phone. Use Settings → Back up regularly. |

## Developing

For fast iteration, build a development client once and run the dev server on your computer:

```bash
npx eas-cli@latest build -p android --profile development   # installs as "Language OS Dev"
npx expo start --dev-client --lan
```

Before committing: `npx tsc --noEmit` and `node --test src/lib/*.test.ts`. See [AGENTS.md](AGENTS.md) for architecture and known pitfalls.
