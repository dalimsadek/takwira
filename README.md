# Kora Team Draw

A team generator for the group: add players with a photo and ratings, tick who is playing, and draw two balanced sides. Every player gets a FIFA-style card, a Tunisian nickname, a roast line and a cartoon avatar.

Live page: https://claude.ai/artifact/DvcFer126BfwsD43hXmXsY

## Folder map

```
index.html                 page shell (header, dialogs); no logic
css/
  base.css                 colours, fonts, buttons, layout, dialogs
  board.css                shared board pieces: player tokens, team sheets, balance bars
  cards.css                small squad card + big FIFA-style card
js/
  main.js                  app controller: picks the game, renders, handles clicks
  core/
    util.js                helpers (escape, random, toast)
    lang.js                current language, tr(), nickname/roast/team name in both scripts
    caps.js                picks where to save: Claude database, own backend, or this browser
    cloud.js               talks to the own backend (login, data, photos), same interface as the Claude database
    store.js               saving/loading players and the last draw
    draw.js                balancing engine, the same for every game
    roster.js              starting players from data/<game>-roster.json
    photos.js              picture rules: 3D avatar > photo > cartoon; resize, upload
    avatars3d.js           3D avatars matched to players by file name
    avatar.js              cartoon face generator
    scene3d.js             3D stage (three.js): camera, lights, dropping cards, clicks
    cardTexture.js         paints the FIFA card used on the 3D board
  ui/
    text.js                ALL interface wording, in Tunisian darja
    cards.js               card HTML
    tilt.js                3D tilt + shine on cards
    board.js               2D tokens, team sheet and balance HTML
    editor.js              add / edit player dialog (limited mode: a player edits only his ratings + photo)
    login.js               login screen (own backend only)
    walkout.js             FIFA-style walkout after a player logs in
  games/
    index.js               list of games shown in the header
    football/              game.js (rules), names.js (banter), scene3d.js (stadium), football.css (2D pitch)
    billiards/             game.js (rules), names.js (banter), scene3d.js (pool hall), billiards.css (2D table)
data/
  football-roster.json     starting squad for football (optional)
  billiards-roster.json    starting squad for billard (optional)
photos/                    preset player photos
avatars/                   preset 3D avatars, one PNG per player: avatars/<name>.png
worker/                    Cloudflare backend (never sent to browsers)
  index.js                 API: login, data, photos, permissions
  users.js                 who can log in, their role and password hash
dev/server.mjs             run the app + backend on your PC (no Cloudflare needed)
wrangler.toml              Cloudflare settings
.assetsignore              files Cloudflare must NOT serve (worker/, dev/, wrangler.toml…)
```

## Wording and banter (two scripts)

The app speaks darja in Latin letters or in Arabic script. The **عربي / Latin** button in the header switches between them, and each viewer's choice is remembered.

- Every button, message and hint: `js/ui/text.js`, with a `LAT` and an `AR` dictionary using the same keys. Static page text uses `data-t="key"` in `index.html`.
- Nicknames, roast lines and team names: `js/games/<game>/names.js`. Each entry is a pair `['Latin', 'عربي']`. Add pairs to the lists.
- Game labels (title, note, rating names, side names) in `game.js` are `{ lat, ar }` objects.
- Players store both versions (`nick` + `nickAr`, `roast` + `roastAr`), so switching never changes anyone's nickname. Players made before the Arabic version only have Latin: press "لقب جديد" on their card.
- House rule for the banter: roast the game (skill, excuses, ego, lateness, unpaid coffee), never families, religion or bodies.

## 3D avatars

A player shows, in order of preference: their 3D avatar, else their photo, else the generated cartoon.
Three ways to give a player a 3D avatar (PNG with a transparent background looks best):

1. **Many at once, in the app:** the **Avatars 3D** button above the squad. Pick all the files together. Each file must be named after its player: `aziz.png`, `Skander Ben Ali.png` or `skander.png`. Case, accents and spaces don't matter, and the first name alone also works. The app says which files matched no one.
2. **One player, in the app:** the **Avatar 3D** field in the edit window.
3. **Shipped with the app:** put `avatars/<name>.png` in this folder (`avatars/aziz.png`) and republish. The app finds it on its own.

## 3D board

`js/core/scene3d.js` is the engine and is the same for every game. Each game gives it a `scene3d` object:
- `build(stage)`: add the surroundings with `stage.add(mesh)`. `stage.T` is three.js, and `stage.canvasTexture()` paints textures.
- `camera(portrait)`: `{ radius, polar, yaw, y }`.
- `place(teamA, teamB)`: where each player stands, `[{ id, side, role, x, z }]`.
- `cardWidth`, and optionally `animate(stage, seconds)`.

Without WebGL the app falls back to the game's 2D `board`.

## Add preset photos and a starting squad

1. Put square-ish photos in `photos/`, for example `photos/aziz.jpg` (JPG, PNG or WebP, about 400×400 px, under 200 KB each).
2. List the players in `data/football-roster.json`:

```json
[
  { "id": "aziz",    "name": "Aziz",    "gk": 30, "def": 72, "att": 81, "photo": "photos/aziz.jpg" },
  { "id": "yassine", "name": "Yassine", "gk": 84, "def": 55, "att": 40, "photo": "photos/yassine.jpg",
    "nick": "El Bab el Msakker" }
]
```

   - `id` must be unique and must never change: it is how the app knows the player was already added.
   - `nick` and `roast` are optional. Leave them out and the app makes them up.
   - The stat keys are the ones in that game's `stats` list (`gk/def/att` for football, `aim/power/safety` for billard).
3. Republish. The app shows an **Add N from roster** button for players not yet in the squad. It never adds them by itself, so edits made in the app are never overwritten.

## Add a new game

1. Copy `js/games/football/` to `js/games/<id>/`.
2. In `game.js`, change:
   - `id`, `name`, `emoji`, `icon`, `drawTitle`, `note`
   - `stats`: the ratings shown on cards and in the editor
   - `storage`: new paths, for example `games/<id>/players`, `games/<id>/state/draw`, and a new `local` key
   - `position(p)` and `overall(p)`
   - `evaluateTeam(players)`: returns `{ size, power, ovr, roles, order, bars, ... }`. `power` is what the engine balances, `roles` maps player id to a short label, `order` is the display order, `bars` are the rows of the balance panel
   - `balanceCost(a, b)`: lower is fairer
   - `board.markings(portrait)` and `board.render(a, b, ctx)`: draw the playing area and place players with `token()` from `js/ui/board.js`
   - `minPlayers`, `maxPlayers`, `samples`, `roster`, `styles`
3. Rewrite the banter in `names.js`, and build the 3D surroundings in `scene3d.js`.
4. Import the game in `js/games/index.js` and add it to `GAMES`.

Nothing in `core/` or `ui/` needs to change for a new game.

## Where data lives

- With the shared database (inside Claude): football players in `players`, its last draw in `state/draw`. Other games use `games/<id>/...`. Do not rename the football paths, or the current squad disappears from view.
- Photos uploaded in the app go to the artifact's asset store. When that is not available (for viewers without edit rights), a small copy is saved inside the player record.
- Outside Claude, everything is saved in the browser only.
- On your own backend (Cloudflare): the same paths, in the D1 database (table `docs`), photos in table `blobs`.

## Matchet: real matches and votes (football)

The "Matchet" tab, next to "Tirage", lists the matches you really played (Match 1, 2, 3…).

1. **Admin** presses "Match jdid" after a match: for each squad player he picks 7amra / Zar9a / Tfarrej (watched) / Ma jech. "Jib mel tirage" fills it from the last draw.
2. Everyone who played **or watched** presses "9ayyem s7abek": each player's card comes one at a time, he gives a note out of 10 (steps of 0.5, top is 9.9, never himself), then picks the best goalkeeper and the best defender.
3. "Homme du match" stays grey with "x/y 9ayymou" until **every** voter has voted. Until then nobody sees other people's notes (the server hides them).
4. When all have voted: the man-of-the-match animation (highest average), best GK and best DEF (most votes), and the match ranking 1→N.
5. Each player's level (the big number on his card, with a ★) becomes the average of his match notes, and the draw uses it.

Admin tools (⚙️ Admin under each match): erase someone's vote (he must vote again), "Sala7" to fix a vote for someone, untick "Yet7seb" to stop counting a voter, "Baddel el compo", delete the match.

All numbers in the app are shown out of 10 (stored ratings 70 → 7.0).

More, once matches are finished:
- **Profil** (from a player's card, or a name in a ranking): badges, record, a chart of his notes match by match, his best match, the teammate he plays best with, and the list of matches.
- **Badges** (js/core/badges.js): 🏆 Homme du match, 👑 Légende (3 HdM), 🧱 El 7it (best keeper ×2), 🛡️ Roc (best defender ×2), 🔥 En feu (8+ last match), 📈 Fi tla3 (3 rising notes), 📅 Dima mawjoud, 👻 Ghayeb. A logged-in player gets a "Badge jdid!" pop-up for each new one. The first three show on the small cards.
- **Private comments**: while voting, "💬 Zid kelma lih (sirr)" opens a small box under a player. Only that player reads it, without the author's name, and only once the match is over (the server never sends comments to anyone else, admin included). They show under the match ranking and in his own profile.
- **📤 Partagi** under a finished match makes a picture (man of the match, best GK and DEF, top 10) for the WhatsApp group. Phones open the share sheet; computers download the PNG.

Data: `matches/<id>` and `votes/<match>__<voter>` in the same `docs` table.

## Logins and roles (own backend only)

The claude.ai page has no login. When the app runs on its own backend (Cloudflare, or `dev/server.mjs`), it opens on a login screen.

- **Admin** (`dali`): changes everything, like before: players, draw, team names, Billard.
- **Player** (his first name, e.g. `ahmed`): sees everything (formation, teams, friends), changes only **his photo** ("Carta mte3i" in the header), and votes after each match. He cannot set his own level: his friends do (see "Matchet").
- The rules are checked **on the server** (worker/index.js), not only hidden in the page.
- After logging in, a player gets a FIFA-style walkout: lights, position, rating, his card, then his card drops in among his teammates. "Contrat jdid!" the first time, "Rja3 lel terrain" after that.

Users and passwords live in `worker/users.js` (as hashes).

### Passwords (keep this repo private)

| Username | Password |
|---|---|
| dali (admin) | `dalidali` |
| ahmed | `ahmed3` |
| amine | `amine3` |
| aziz | `aziz7` |
| bourawi | `bourawi9` |
| jasser | `jasser3` |
| douiri | `douiri8` |
| hamda | `hamda7` |
| mounib | `mounib1` |
| ibrahim | `ibrahim0` |
| daniel | `daniel10` |
| skander | `skander4` |
| radhi | `radhi2` |
| bmohamed (B.Mohamed) | `bmohamed6` |

If you change one, update this table too. To change a password, run this in the `kora-team-draw` folder, then push to GitHub:

```powershell
node worker/set-password.mjs ahmed NewPassword123
```

Or make the hash yourself and paste it into `pass`:

```powershell
node -e "console.log(require('crypto').createHash('sha256').update('kora-team-draw:'+process.argv[1]).digest('hex'))" NEWPASSWORD
```

To add a friend: add a line in `worker/users.js` (`pid` = his card id, `r-<id>` for roster players), redeploy.

## Try the backend on your PC

```powershell
node kora-team-draw/dev/server.mjs --fresh
```

Open http://localhost:8787, log in as `dali`, press "Zid el 10 mel liste", draw, then log out and log in as a friend. Data is kept in `dev/local.sqlite` (`--fresh` empties it).

## Host it on Cloudflare

You need a free Cloudflare account and Node.js. Run these in the `kora-team-draw` folder.

1. Log in to Cloudflare: `npx wrangler login`
2. Create the database: `npx wrangler d1 create kora-team-draw`, then copy the `database_id` it prints into `wrangler.toml`.
3. Set the secret that signs logins (any long random text, keep it private): `npx wrangler secret put SESSION_SECRET`
4. Deploy: `npx wrangler deploy`. It prints the address, like `https://kora-team-draw.<you>.workers.dev`.
5. Open it, log in as `dali`, press "Zid el 10 mel liste", then do a draw. The tables are created by themselves on first use.
6. Check that `https://…/worker/users.js` gives "Not found". If it shows the file, `.assetsignore` was not applied: do not share the link until that is fixed.
7. Send the link to the friends: username and password = their name.

To update later: change files, run `npx wrangler deploy` again. The squad stays in D1.

Note: the passwords are simple on purpose (first names), so anyone who knows a friend's name can log in as him and change his card. That only touches that one card; the admin can fix it. Change the passwords in `worker/users.js` if you want it stricter.
