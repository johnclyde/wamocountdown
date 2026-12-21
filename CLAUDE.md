# Countdown maintainer notes

Read [README](README.md) for local setup, match rules and the browser walkthrough. Use Node 20 or newer. No frontend compilation is required.

- `src/index.js` creates Express and Socket.IO, serves the local assets, and exposes the clock sync route.
- `src/rooms.js` handles room admission, roles, reconnect, expiry and the state sent to each client. Only hosts receive the deck. Players and the audience see the current slide.
- `src/match.js` handles server timing, scoring, resets and slide changes. Pass explicit times to the rules tests. Keep a single clock authority and reject events from earlier questions.
- `src/room.html` and `src/scripts/room.js` provide the shared display, keyboard and touch buzzer. `src/scripts/host.js` provides host controls, previews and inline confirmations.
- `src/creator.html`, `src/scripts/creator.js`, `src/scripts/convert.mjs` and `src/scripts/ui.js` provide deck editing, conversion and math rendering. The JSON interchange format uses integer milliseconds. Zero means untimed.
- Run `npm test` and `npm run test:browser` after a change affecting the room flow. Keep browser screenshots, local data and credentials out of commits.
