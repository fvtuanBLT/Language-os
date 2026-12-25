This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

---

# Language OS — project handoff (read this before changing anything)

## What this is
A **voice-first** language tutor, Android only, sideloaded APK (see `SETUP.md`).
Core loop: talk continuously by voice with a Gemini Live tutor (Bridge = native language with target phrases mixed in, Immersion = target language only) → new words from the conversation are saved into a daily lesson → the Review tab plays a native reference voice and scores the user's pronunciation → FSRS schedules reviews on later days.
The learner picks a **target** language and a **native** language (meanings and feedback are written in it) in Settings. UI text is English.

## Architecture (no backend)
- **All AI = Gemini free tier**, called directly from the phone with the user's key (stored in `expo-secure-store`). No server.
- **SQLite on the phone is the source of truth** (`src/lib/db.ts`, schema + migrations in `src/lib/schema.ts`). AI providers are replaceable; never make them the database.

| File | Role |
|---|---|
| `src/lib/languages.ts` | Supported languages: name, reading aid (pinyin / kana / romanization), TTS voice style, extra tutor rules. Add a language = add an entry |
| `src/lib/live.ts` | `LiveSession`: Gemini Live over raw WebSocket (mic PCM16 → WS → PCM24k playback), transcripts, auto-reconnect with session resumption, setup timeout, model fallback chain |
| `src/lib/live-core.ts` | Pure helpers (tested): PCM/WAV encode, base64, UTF-8 decode, transcript merge, `findContent`, `classifyClose` |
| `src/lib/prompts.ts` | 2 tutor modes (`bridge`, `immersion`) + system prompt built from native/target language |
| `src/lib/gemini.ts` | Interactions API wrapper: `askJson` (structured JSON, text/audio input), `speak` (TTS → WAV), model fallback lists |
| `src/lib/lesson.ts` | Save session → extract words (term, reading, meaning, example) → daily lessons per language, TTS cache, pronunciation assessment, FSRS grading, queries |
| `src/lib/schema.ts` | SQL schema + `migrate()` (tested with `node:sqlite`). Words are unique per `(lang, term)` |
| `src/lib/pinyin-score.ts` | Mandarin only: on-device pronunciation score (tested): initial 35% + final 35% + tone 30% per syllable |
| `src/lib/audio-io.ts` | Play base64 WAV, hold-to-talk capture → WAV |
| `src/lib/zh.ts` | Mandarin display: Simplified→Taiwan Traditional for `zh-TW` (OpenCC `cn→twp`) + pinyin (pinyin-pro) |
| `src/lib/settings.ts` | SecureStore-backed settings + `useSetting` hook |
| `src/lib/backup.ts` | Backup/restore as JSON through the share sheet; also reads v1 (Mandarin-only) backups |
| `src/lib/curriculum.ts` | Static Taiwan Mandarin path: 4 levels × 4 units × 8 words (pinyin, EN, VI) + 2 patterns each (tested) |
| `src/lib/stroke.ts` / `hanzi.ts` | Handwriting stroke matching vs Hanzi Writer medians; stroke data fetched from jsDelivr and cached in SQLite |
| `src/components/hanzi-canvas.tsx` / `write-screen.tsx` | 田字格 canvas (strokes drawn as rotated Views, no SVG lib) and writing practice (watch / trace / recall) |
| `src/components/mascot.tsx` | Luni, the pixel tutor: layered 48×48 sprite drawn as Views (`sprite-core.ts` runs), 12 fps timer, moods (idle / connecting / listening / speaking / happy / encourage / sad) |
| `src/components/summon.tsx` | Capsule intro on Talk (once per launch): pixel pod → wobble → burst → Luni bounces in; `onOpen` plays `sfx.ts` jingle and Luni and the author greet the learner in the `native` language (`greeting()` in `languages.ts`, Gemini TTS) |
| `src/lib/sfx.ts` | Synthesized 8-bit summon jingle (square waves + noise pop), played via `playSamples()` in `audio-io.ts` |
| `src/app/interpret.tsx` | Interpret tab: `LiveSession` with `interpreterPrompt(a, b)` (prompts.ts), user line + following tutor line = one pair, placed in columns by `detectLang()` (languages.ts, script heuristic); `muted` skips playback; words saved via `saveWordsFromText` on stop |
| `src/lib/web-audio.ts` | Web-only stand-in for `react-native-audio-api` (aliased in `metro.config.js`): `AudioRecorder` (getUserMedia + ScriptProcessor, downsampled chunks), `createBufferQueueSource`, `decodePCMInBase64`, iOS tap-to-unlock of AudioContexts |
| `src/lib/web-db.ts` | Web-only database: sql.js 1.17.0 (vendored in `public/sqljs/`, loaded by `<script>`) behind the slice of the expo-sqlite API the app uses (`Db` in db.ts); the file is saved to IndexedDB, debounced + on `pagehide` |
| `src/app/+html.tsx`, `public/` | Web shell for the iPhone/iPad home-screen app: iOS meta tags, `manifest.json`, Luni icons (`scripts/luni_icon.py`); removes the old `coi-sw.js` service worker from earlier builds |
| `src/components/orb.tsx` / `language-picker.tsx` | Shared start/stop orb (Talk, Interpret) and setting-bound language chips (Settings, Interpret; `row` = one scrolling line) |
| `src/lib/sprites.ts` | Generated sprite layers + palette (purple pastel). Regenerate with `python scripts/lumi_sprites.py preview.png src/lib/sprites.ts`; never hand-edit the grids |
| `src/lib/sprite-core.ts` | Pure (tested): `composite`, `runs`, RMS `levels`, `mouthFor` (bands + hysteresis) |
| `src/lib/voice-meter.ts` | Loudness timeline for lip-sync: `schedule()` from `live.ts` / `audio-io.ts` playback, `clear()` on flush, `setMic()` from recorders |
| `src/app/index.tsx` | Talk tab (Luni, orb, mode chips, live transcript, auto-save) |
| `src/app/review/*` | Review tab: lessons by day for the current target language, word list, practice (listen / hold-to-speak / score) |
| `src/app/learn/*` | Learn tab: structured path, only for `zh-TW`; other languages see a note pointing to Talk |
| `src/app/settings.tsx` | Key, name, target + native language, headphones mode, Live model, voice, backup |

Mandarin (`isZh`) gets extras the other languages don't: pinyin scoring (others are scored directly by Gemini), character writing, the structured path, Han-only terms.

## Commands
```bash
npx expo start --dev-client --lan   # dev server; the dev client connects to http://<laptop-ip>:8081
npx tsc --noEmit                    # typecheck
node --test src/lib/*.test.ts       # pure-logic tests (Node runs the .ts directly)
npx expo-doctor                     # config/deps check
npx eas-cli@latest build -p android --profile development   # dev client APK (only when native deps change)
npx eas-cli@latest build -p android --profile preview       # stable APK (JS embedded, works without a laptop)
.\publish.cmd                      # OTA update → stable app (channel "preview", android only), no reinstall
```

**Two apps** (`app.config.js`): default = stable app `com.languageos.learn` "Language OS" (JS bundled, OTA via expo-updates, channel `preview`, runtimeVersion policy `fingerprint`); `APP_VARIANT=development` (set in the `development` EAS profile) = dev client `com.languageos.app`. They have separate data.
The EAS account (owner + projectId) is **not** in the repo: `app.config.js` reads the git-ignored `eas.local.json`. `.easignore` mirrors `.gitignore` but lets that file reach EAS Build — keep the two in sync.

## Rules that matter here
- **Avoid new native modules.** A JS-only change ships as an OTA update; a native change needs a new EAS build. Native modules already in the build: expo-sqlite, expo-secure-store, expo-keep-awake, react-native-audio-api, expo-updates, expo-dev-client, plus the Expo template modules. Solve problems with these first.
- Keep the design language: warm paper + ink + one jade accent (`src/constants/theme.ts`), serif display titles, `Screen` + `ThemedText` components. No gradients, no card clutter.
- Keep it minimal: no speculative abstractions; add a `ponytail:` comment when deliberately cutting a corner.
- Never commit personal data: API keys, `eas.local.json`, user names, build IDs.

## Gotchas already discovered (don't re-learn them)
1. **react-native-audio-api 0.13**: `AudioBufferQueueSourceNode.start()` with no args throws `offset must be a finite non-negative number: -1` (its default offset fails its own check). Always call `start(0, 0)`. `AudioBufferSourceNode.start()` is fine.
2. No Android echo cancellation in that lib → by default the mic is **muted while the tutor speaks** (half-duplex). "Headphones mode" enables full duplex / barge-in.
3. **Gemini Live**: endpoint `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=…`. Input `audio/pcm;rate=16000`, output PCM 24 kHz. Connection lives ~10 min → `sessionResumption` handle + `contextWindowCompression: { slidingWindow: {} }`, reconnect on `goAway`/close. Server frames arrive as binary JSON (hence `utf8Decode`). Native-audio models pick the language automatically (no languageCode). The mic only starts after `setupComplete`, so a session stuck on "Connecting…" never records — `SETUP_TIMEOUT_MS` turns that into a retry / visible error.
4. **Text/TTS/audio-understanding use the Interactions API** (`POST /v1beta/interactions`, header `x-goog-api-key`, `store: false`). The REST response envelope is not documented, so outputs are located with `findContent()` (DFS for `{type:'text'}` / `{type:'audio'}`); unexpected shapes are logged as `[gemini] no text in …`.
5. Mandarin transcripts can come back in Simplified → display via `displayZh(text, lang)` (Taiwan Traditional for `zh-TW` + pinyin). Never run it on non-Mandarin text: Japanese kanji would be "converted" too.
6. Mandarin pronunciation: the LLM only transcribes the pinyin it **heard**; the score is computed locally in `pinyin-score.ts` (position-wise alignment — upgrade to DP alignment if syllable counts often differ). Other languages: Gemini returns `heard` + `score` directly.
7. Expo SDK 57 bundles routes lazily in dev; typed routes can lag behind new files (`'/review' as Href` in `index.tsx`).
8. Test files live next to code as `*.test.ts`, use only erasable TS syntax, and are excluded in `tsconfig.json`.
9. Killing the shell that runs `expo start` can leave an orphan `node` holding port 8081 — stop that process before restarting.
10. **OTA only reaches the app if the native fingerprint matches the installed build** (runtimeVersion policy `fingerprint`). Native deps, the resolved app config and root config files (`.gitignore`, `.easignore`, …) are part of the fingerprint → editing them makes `publish.cmd` publish to a runtime no phone has (it still prints "Published!"). `package.json` scripts are skipped (`fingerprint.config.js`). After such edits run `npx eas-cli@latest fingerprint:compare --build-id <latest preview build id> --environment preview`; if it differs, rebuild the preview APK. Never run `eas update` without `--platform android`: the all-platform run fails on web (expo-sqlite) AND writes an iOS `runtimeVersion` into `app.json`.
11. Free tier (Sept 2026, AI Studio rate-limit page): Gemini 3.8 Live = unlimited requests/day, 65K tokens/min. Other free models: `gemini-3.8-flash`, `gemini-3.5-flash`, `gemini-2.5-flash`, `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`, `gemini-3.1-flash-live-preview`, `gemini-2.5-flash-native-audio-preview-12-2025`. Google retires preview models — check the deprecations page when a model stops answering.
12. If the phone can't reach `generativelanguage.googleapis.com` (Private DNS / VPN / router blocking), every call hangs until its timeout — it looks like an app bug but isn't.
13. Luni's mouth follows an estimated playhead (`Date.now()` timeline of queued chunks), not the native playback position. The frame is computed in the timer, never in render: React Compiler could memoize a render-time read of the meter.
14. **Web (iPhone/iPad) is a real target now.** Code that runs at import time must work in Node SSR (`expo export -p web` pre-renders every route) and in Safari. Web does NOT use expo-sqlite: its OPFS sync access handles only exist from iOS 17, so it can't open a db on an iPhone 8 (iOS 16) → `web-db.ts` (sql.js + IndexedDB), opened async: `dbReady` in db.ts, awaited by `_layout.tsx`. Never touch `db` at import time. No SecureStore on web (`settings.ts` uses localStorage), no native recorder (`web-audio.ts`). `metro.config.js` is not part of the Android fingerprint (checked); re-run `fingerprint:compare` after touching it anyway. Deploy: `publish-web.cmd`.

## Ideas / next steps
1. Structured paths for more languages (generalize `curriculum.ts` per language).
2. Better non-Mandarin pronunciation scoring (phoneme-level, like the pinyin scorer).
3. Memory of the learner across sessions; reference audio for example sentences / patterns.
4. Groq turn-based fallback (Whisper STT + an open model) if Gemini quotas ever run out.
5. Handwriting polish: real calligraphic outlines (needs react-native-svg or Skia → native rebuild), free-form recognition, Japanese kana/kanji writing.
