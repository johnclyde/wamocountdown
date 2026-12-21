# WAMO Countdown

A live math round for two competitors, a host and an audience. Andrew Chen developed the original Countdown platform for the [Washington Math Organization](https://wamomath.org/). This fork adds a host desk, a touch buzzer and a shared match clock.

## Run a practice match

Use Node.js 20 or newer. From the repository root, run

```sh
npm ci
HOST=127.0.0.1 npm start
```

1. Open [Countdown](http://127.0.0.1:8000/) and click **Open a practice room**. The deck has a title and five 45-second questions with separate answers.
2. Choose **Copy invite**. Open that link in two fresh tabs and join under different names. A third guest can watch or project the round. When testing on one computer, keep the host tab separate.
3. On the host screen, admit each person. Choose **Seat 1** and **Seat 2** for the two competitors. Unseated viewers see the current question and the scores.
4. Select **Start problem 1** and confirm, or press the right arrow followed by Enter. A player taps **Buzz in** or presses Space. Mark the answer **Correct** to give a point, or **Incorrect** to reopen the remaining time for the other player.
5. Select **Show answer**, confirm, then **Show score**. The room sees both names, points and the lead or tie. Choose **Start problem 2** to continue. The first player to three wins. After the final score, **New match** asks before resetting. Under **Setup**, **Reset match** clears attempts and scores and returns to the first slide. Seats, names and the deck stay in place.

## Run a room

**Host a room** accepts a room name, your name and a private host key you choose for that room. Use the same room name and host key for a second host. Share only the player invitation. Each room has a separate six-digit join code. The waiting room starts on. Turning it off admits everyone waiting and lets new viewers enter.

For a trusted local network, run `npm start` on the host and open the server's LAN address from the host browser before copying the invite. A loopback address only works on that computer. Set `PORT` to change port 8000. The copy button offers selectable text when clipboard access is unavailable.

### During play

- Use the arrow keys or slide previews to navigate. Check the destination in the strip below the controls. Press Enter to confirm or Escape to stay. The timer runs until you confirm.
- The score screen is live. Corrections made in **Setup** appear for everyone. Use the left arrow to return to the answer without starting a timer. In a problem-only deck, **Show score** appears when the problem ends.
- Timed slides normally start immediately. **Read before starting clock** opens buzzers while you read each timed question, then **Start clock** starts the full time. An incorrect early answer keeps the reading period open for the opponent. Untimed slides always lock both buzzers.
- The first eligible buzz received by the server pauses the clock. Each player gets one try per question. Both misses close the question. **Clear** removes attempts. If the clock is paused, press **Resume** to continue. **Restart** gives both players the full time.
- Use **Setup** for names, seeds 1–12, score corrections and reset. Focus view hides the side panel. Sound starts muted and can be enabled per screen.
- Refresh the same tab to recover a seat. Leave deliberately with **Leave**. A disconnected seat stays visible to the host, who can unseat it or assign a replacement.

### Build a deck

Use the [slide editor](http://127.0.0.1:8000/creator) for live math previews, reordering, undo after removal and JSON export. Use **Slides → Load slides** on the host to import a file, paste JSON or open the original AIME example. Loading stops the clock on slide one and keeps the scores.

The editor shows seconds. Files keep the original millisecond format.

```json
[
  { "statement": "Evaluate $3^2 + 4^2$.", "timeMS": 45000 },
  { "statement": "Answer: $25$", "timeMS": 0 }
]
```

Use zero for an untimed slide. Begin an answer with `Answer:` or `Solution:` to include it in the **Show answer → Show score** sequence. The score screen is separate from your deck and won’t change the exported file. Use `$…$`, `$$…$$`, `==Heading==` on its own first line and basic tags such as `[b]`, `[i]` and `[u]`. Math, fonts and buzzer sounds are served locally. The [converter](http://127.0.0.1:8000/converter) accepts Overleaf items such as `\item What is $10\%$ of $50$? % 5`. It makes a 45-second question and an untimed answer for each item.

### Operating limits

Use a trusted room network. This is an in-memory, single-server event tool. The host key controls a room and there are no permanent accounts. Restarting the server clears all rooms. Empty rooms expire after 30 minutes. Save the deck and record results separately. Network latency can affect arrival order. Use a common wired network for close competition rounds when possible.

The routes `/`, `/admin`, `/play`, `/creator`, `/converter` and `/sync` remain available. The host and player pages still accept room, name and key parameters, but participants now use the room's join code. Generate fresh player invitations. All clients should reload when switching server versions.

## Test

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The browser test starts a temporary loopback server and uses synthetic participants in separate browser contexts. Set `CHROMIUM` to an installed Chromium executable to skip the browser download. Set `COUNTDOWN_SHOTS` to a directory outside the repository for screenshots.

[MIT license](LICENSE) · Original work © 2025 Andrew Chen
