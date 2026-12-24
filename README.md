<a href="https://denovo.lol"><img src="docs/cover/cover.png" alt="denovo. Find a duo for Valorant, LoL, TFT and Overwatch. A large golden disc with a question mark in the middle and the word AGAIN around the rim."></a>

# denovo

denovo is a duo finder for Valorant, League of Legends, TFT and Overwatch. Free, for players 18+: **https://denovo.lol**

## How it works

You see each other's name only after you both accept. Players type in their own rank, and denovo does not check it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/drawings/user-flow-dark.png">
  <img width="640" src="docs/drawings/user-flow-light.png" alt="User flow. Start: open denovo.lol and pick your game. Signed in? If no, sign in with Discord. Then an age check, only once. 18 or older? If no, the flow ends, because denovo is 18+ only. If yes, say who you want. Play right now? If yes, wait in the live queue. If no, ask someone on your list. Both accept? If no, keep looking from the step where you say who you want. If yes, add each other and play. Then each answers in private. Both say yes? If yes, pick the next time and play again. If no, the duo ends.">
</picture>

## Architecture

denovo is a React app on Cloudflare Workers. Fixed rules decide who can play together. AI only compares what players write and sorts reports.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/drawings/architecture-dark.png">
  <img src="docs/drawings/architecture-light.png" alt="Architecture. On the player's device, the player opens the page, built with React and Vite. On Cloudflare, Workers assets send the static page files. The page sends searches to the backend, a Cloudflare Worker, and gets results. The backend handles sign-in, rules, searches and duos. Cron Triggers wake it up on a timer. The backend and the live queue, a Durable Object, exchange joins and matches. Both use the D1 database: the backend reads and saves, and the live queue saves new duos. Both send players' texts to Workers AI, and the backend also sends reports. Outside Cloudflare, the backend uses Discord for sign-in and sends alerts through the push service of the browser to the page.">
</picture>

## Run it

You need [Bun](https://bun.sh).

```bash
bun install
cp .dev.vars.example .dev.vars
bun run dev
```

Add `/?as=kai` to the address that Vite prints. The sign-in button then signs you in as a test player. The rank emblems are not in this repo, so ranks show without a picture.

Run the tests with `bun run verify`. Before you change code, read [AGENTS.md](AGENTS.md).

## Licence

[MIT](LICENSE), except game names, logos and rank emblems, which belong to their owners.

*denovo isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc. denovo is not affiliated with or endorsed by Blizzard Entertainment.*
