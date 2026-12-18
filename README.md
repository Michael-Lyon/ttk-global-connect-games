# TTK Global Connect Call Games

A live Christmas game for 20–30 kids on a video call. Share the host screen on the call. Kids join on their own phone with a 4-letter room code, answer on their device, and only find out the right answer after the question ends. Scores, a leaderboard after every question and a winners' podium are built in.

Games: Zoomed-in pictures, Anagrams, Christmas quiz and Imposter. Each has three difficulty levels: Warm-up, Classic and Champion.

## 1. Try it on your own computer first (no setup)

From this folder:

```bash
python3 -m http.server 8000
```

- Host: http://localhost:8000/host.html?local=1
- Players: open http://localhost:8000/?local=1 in a few more tabs of the same browser.

`?local=1` connects tabs inside one browser only. It's for testing, not for the call.

## 2. Create the Supabase project (5 minutes, free)

Supabase sends the live messages between the host screen and the kids' phones. No database tables are needed.

1. Go to supabase.com, sign in and create a new project. Any region is fine; pick the closest one.
2. Open **Project Settings → API** (on some dashboards it's **Data API** or **API Keys**).
3. Copy the **Project URL** and the **anon / publishable** key. Don't use the `service_role` or secret key.
4. Paste both into `js/config.js`:

```js
export const SUPABASE_URL = 'https://xxxx.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJ...';
```

The anon key is meant to be public, so it's fine in this file.

If players get stuck on "Joining room…", go to **Realtime → Settings** in Supabase and make sure public channels are allowed. They are by default.

## 3. Deploy to Vercel

Option A, through GitHub: push this folder to a repo, then in Vercel choose **Add New → Project**, import the repo and deploy. Leave the framework as **Other**. There's no build step.

Option B, from your terminal:

```bash
npx vercel        # first time: answer the prompts
npx vercel --prod
```

You'll get an address like `ttk-games.vercel.app`.

- Host screen: `https://your-app.vercel.app/host`
- Kids join at: `https://your-app.vercel.app` (the host screen shows this, the code and a QR code)

## 4. On the day

1. On a laptop, open `/host` and **share that browser tab** on the call.
2. Kids open the join link on a phone or tablet (scan the QR code or type the address), enter the code and their first name.
3. Pick a game, a difficulty and the number of questions, then press **Start**.
4. A question ends when everyone has answered or the timer runs out. Press **Next question** (or the space bar).
5. Scores add up across games. Use **Reset scores** in the lobby to start fresh.

Tips:

- Do one practice question with Warm-up first so everyone learns the buttons.
- To remove a rude name, press ✕ next to it in the lobby. On the imposter clue screen, **Hide** removes a clue.
- If the host tab is refreshed by accident, the room resumes with the same code and scores. **New room** starts over.
- Kids can rejoin after refreshing; their score is kept on the same phone and browser.

## How scoring works

- Quiz games: a correct answer earns 500 points, plus up to 500 more for answering quickly, plus a streak bonus of 50 per answer in a row (up to 250).
- Imposter: anyone who votes for an imposter gets +500. An imposter who isn't the most-voted player escapes and gets +1000. At Warm-up, the "imposter" just has a slightly different picture and doesn't know it.

## Known limits

- One host per room. Don't open the host screen on two computers.
- The correct answer never reaches the phones before the reveal. Imposter cards are sent to every phone, though, so a child who knows how to use browser developer tools could peek. That's fine for a kids' party.
- Supabase's free plan allows far more than 30 live connections.

## Files

- `index.html`, `js/play.js`: the player screen
- `host.html`, `js/host.js`: the host screen
- `js/content.js`: questions, words and imposter cards. Edit here to add your own.
- `js/art.js`: the hand-drawn pictures
- `js/bus.js`, `js/config.js`: connection to Supabase
- `vendor/`: Supabase client 2.x and a QR code library, bundled so nothing else needs to load
