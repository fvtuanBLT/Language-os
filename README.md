# Language OS

A voice-first language tutor for Android. You **talk** with an AI tutor, the new words you meet become **daily lessons**, and you **review** them by speaking — with spaced repetition deciding what comes back when.

No backend, no subscription: everything runs on your phone with your own free [Gemini API key](https://aistudio.google.com/apikey), and your data stays in a local SQLite database.

> Personal project, shared for fun. Goal: a polyglot's daily practice tool.

## Features

- **Luni** — ftb_vo's Language Monster: a pixel-art tutor that pops out of its capsule, lip-syncs to the tutor's voice, perks up its ears while you speak and cheers (or encourages) after each pronunciation score. Drawn with plain Views, no extra native modules.
- **Talk** — continuous voice conversation with Gemini Live, live transcript of both sides.
  - *Bridge* mode: chat in your own language and pick up phrases in the language you're learning.
  - *Immersion* mode: talk only in the target language; the tutor helps when you're stuck.
- **Interpret** — a two-way live interpreter for talking with someone else: each of you speaks your own language, Luni detects which one, shows it and says the translation for the other person, side by side in two columns. New words in the language you are learning still go to Review.
- **Auto-saved vocabulary** — words from the conversation are extracted (term, reading, meaning in your language, example sentence) into today's lesson. Tap **+ Save** on any tutor line to keep every word in it.
- **Review** — listen to a native reference voice, hold to speak, get a pronunciation score and one concrete tip. Scores drive an [FSRS](https://github.com/open-spaced-repetition/ts-fsrs) review schedule.
- **14 languages** out of the box: English, Mandarin (Taiwan / Mainland), Japanese, Korean, Vietnamese, French, German, Spanish, Italian, Portuguese, Russian, Thai, Indonesian. Adding one is a single entry in [`src/lib/languages.ts`](src/lib/languages.ts).
- **Mandarin extras** — on-device pinyin scoring per syllable (initial / final / tone), stroke-order handwriting practice, and a 16-unit Taiwan Mandarin path (daily life → university → tech workplace).
- **Backup / restore** through the Android share sheet.
- **iPhone / iPad** as a home-screen web app (no Apple developer account, never expires): open the site in Safari → Share → *Add to Home Screen*. Same features; data stays in that device's browser.

## Getting started

See **[SETUP.md](SETUP.md)** (English) or **[HUONG-DAN-CAI-DAT.md](HUONG-DAN-CAI-DAT.md)** (Tiếng Việt).

iPhone / iPad: `publish-web.cmd` builds the web version and deploys it to EAS Hosting (free); open the printed URL in Safari and add it to the Home Screen.

Short version (Android): `npm install` → put your Expo account in `eas.local.json` → `npx eas-cli@latest build -p android --profile preview` → install the APK → paste your Gemini key in Settings.

## Tech

Expo SDK 57 · React Native · Expo Router · expo-sqlite · react-native-audio-api · Gemini Live (WebSocket) + Gemini Interactions API · ts-fsrs · pinyin-pro · OpenCC.

```bash
npx tsc --noEmit                 # typecheck
node --test src/lib/*.test.ts    # pure-logic tests
```

Read [AGENTS.md](AGENTS.md) before changing code — it lists the architecture and the gotchas already discovered.

## Contributing

Ideas that would help most: structured paths for more languages, better pronunciation scoring for non-Mandarin languages, iOS testing. Issues and PRs welcome.

## Who built this

Language OS was built by **ftb_vo** ([@fvtuanBLT](https://github.com/fvtuanBLT)) together with **Claude**, Anthropic's AI, working as a pair in [Claude Code](https://claude.com/claude-code). The owner decided what to build, set the direction and tested every change on a real phone; Claude wrote most of the code, the tests and these docs. Commits made this way carry a `Co-Authored-By: Claude` line.

## License

[MIT](LICENSE)
