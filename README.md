# Luffy-clicky 👒

A desktop AI buddy in One Piece style. It works like HeyClicky: press a hotkey, talk to Luffy, and he looks at your screen, answers out loud, draws right on top of your apps, and plans tasks with you.

Built with **Electron + React + TypeScript + Vite**. It runs on Windows, macOS and Linux.

> Fan-made app. One Piece belongs to Eiichiro Oda / Shueisha. Luffy-clicky is not affiliated with HeyClicky or the One Piece rights holders.

## What it does

- **Talk to Luffy**: chat with a Straw Hat captain persona. Answers stream in, can be read aloud, and can be copied.
- **Sees your screen on demand**: press **📷 See screen** or the hotkey. Luffy gets a screenshot for that one answer and never saves it to disk.
- **Draws on your screen**: the AI adds markers with simple tags (`[[circle:...]]`, `[[arrow:...]]`, `[[point:...]]`, `[[rect:...]]`, `[[pen:...]]`, `[[text:...]]`). They are drawn on a transparent, always-on-top layer that covers your whole screen. You can also turn on the blue pen and draw back. Press **Esc** to close the layer.
- **Nakama agents**: a crew of ready-made agents (Nami, Zoro, Usopp, Sanji, Robin, Chopper), each with its own chat and memory. Add your own. Ask for a task and the agent answers with a **Task plan** and a **⛵ Set Sail** button. Steps with an `open` or `copy` action open a link or copy text to your clipboard; the rest are ticked off by you.
- **Ship's Log**: every chat, searchable, stored on this device only.
- **Voice**: answers are spoken with your computer's built-in voice. Voice input uses the microphone: in the desktop app it records and sends audio to your provider's Whisper-compatible endpoint (OpenAI, Groq or a custom server); in a Chrome browser preview it uses the browser's speech recognition.
- **Demo mode**: without an API key the app still works with sample replies, so you can try every screen first.
- **Hotkey** (desktop): `Alt + Shift + L` (falls back to `Ctrl + Shift + Space`). It opens Luffy, grabs a screenshot, and starts listening.
- **Tray icon** (desktop) to reopen the app or quit.

## AI provider

Bring your own key. Open **Settings**, choose a provider and paste the key:

| Provider | Vision + chat | Voice input (desktop) |
| --- | --- | --- |
| OpenRouter | yes | no (use typing) |
| OpenAI | yes | yes (`whisper-1`) |
| Groq | yes | yes (`whisper-large-v3-turbo`) |
| Custom / Ollama | depends on the model | if the server has `/audio/transcriptions` |

Any OpenAI-compatible `/chat/completions` endpoint with streaming and vision (`image_url` data URLs) works. Pick a vision model so Luffy can actually see screenshots.

- In the desktop app the key is stored on your device only, encrypted with the OS keychain through Electron `safeStorage` when available (`luffy-key.bin` in the app's user data folder).
- In the browser preview the key stays in this browser's local storage.
- Nothing goes through a Luffy-clicky server. Requests go directly from the app to your provider.

## Run it

```bash
npm install
```

**Desktop app (development):**

```bash
npm run desktop
```

This starts Vite on port 3000 and opens the Electron window. You can also run `npm run dev` and `npm start` in two terminals.

**Browser preview only:**

```bash
npm run dev          # http://localhost:3000
```

**Type check and production build:**

```bash
npm run build
```

**Build installers** (electron-builder, output in `release/`):

```bash
npm run dist
```

## Privacy

- Luffy looks at your screen only when you press **See screen** or the hotkey.
- Screenshots are kept in memory for that answer, sent to your provider with the request, and stripped before chats are saved.
- Chats, agents and memory are stored locally (localStorage inside the app).
- **Settings → Erase all my data** deletes chats, agents, memory and the saved API key.

## Good to know / limits

- **Task plans are guided, not full mouse control.** The Set Sail button runs `open` and `copy` steps automatically. Luffy does not move your real mouse or type in other apps. Steps without an action are checklists for you.
- **Browser preview differs from desktop.** Screen capture uses `getDisplayMedia`, so the browser asks for permission and it may be blocked inside an embedded preview. The drawing layer is limited to the page instead of the whole screen. There is no global hotkey or tray.
- **Hotkey, tray, overlay window** are implemented in `electron/main.cjs` but were only syntax-checked in this Linux VM (no display available), so try them on your machine.
- **Ollama** needs this app's origin in `OLLAMA_ORIGINS` (for example `OLLAMA_ORIGINS=*`) to allow requests from the renderer.
- **Voice quality** depends on the voices installed on your OS; Luffy prefers an English male voice when one exists, and the speaking rate is adjustable in Settings.
- Speech recognition in the browser preview is fixed to English (Chrome's Web Speech API). Typing works in any language the model supports.

## Project layout

```
electron/main.cjs        Main process: window, tray, hotkey, screen capture, overlay window, encrypted key, transcription proxy
electron/preload.cjs     Safe bridge exposed to the UI as window.luffy
src/App.tsx              App state, streaming chat, demo mode, overlays, routing between views
src/components/          LuffyAvatar, Sidebar, Conversation, StepPlan, Overlay, AgentsView, LogView, SettingsView, Markdown
src/lib/ai.ts            OpenAI-compatible streaming client + provider presets
src/lib/annotations.ts   Parses [[point/circle/arrow/rect/text/pen/step:...]] tags
src/lib/prompts.ts       Luffy persona, drawing rules, built-in Nakama agents
src/lib/speech.ts        Text-to-speech and voice input (browser + desktop)
src/lib/store.ts         Local persistence (screenshots are stripped before saving)
src/lib/demo.ts          Sample replies for demo mode
src/lib/desktop.ts       Desktop bridge or browser fallbacks
scripts/desktop.mjs      Starts Vite + Electron together
scripts/make-icon.mjs    Renders build/icon.png from SVG
```
