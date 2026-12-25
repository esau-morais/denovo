# Where things are

Files are grouped by what they are for, not by what kind of file they are. [SCREENS.md](SCREENS.md) says what a player sees and at which address.

## The page, `src/`

| Folder | What it holds |
| --- | --- |
| `routes` | One short file per address. It only says which screen to show. |
| `stage` | What stays in place while screens change: the background, the header, the disc and the footer. |
| `home` | The home page: the form, your duos and searches, the question and the FAQ. |
| `queue` | The page at `/queue`, the live queue behind its switch, and the screen for a player it found. |
| `search` | The sentence, its hours and filters, the people who fit, the people you hid, and the asks to play. |
| `duo` | A duo: play, answer, rate, agree on the next time, report. |
| `invite` | Making an invite link, and opening one. |
| `pages` | The plain pages that load on their own: privacy, terms, contact, changelog and review. |
| `account` | Your profile, who is signed in, sign-in, the age check and browser notifications. |
| `player` | The choices a player makes, and how another player is described. |
| `disc` | The 3D disc and the opening. |
| `ui` | Small pieces that many screens use. |
| `i18n` | All text. Two files per language: the app and the legal pages. `changelog.ts` has both languages. |
| `lib` | The call to the worker, the query client, and `store`, a value that lives outside React. |

`shared/` holds the rules and types that the page and the worker both use. `worker/` is the API. `bunfig.toml` holds the rules for lint and format, and `lint/` the one rule that Bun does not have.

## Where a change goes

- **A new screen.** Add a file in `src/routes`. Screens around the disc go in `_stage`, and the ones for signed-in players in `_stage/_player`. The screen calls `useStage` to say what the disc and the background do. Add its address to `public/_redirects`, or a reload answers 404. A page that search engines may list goes in `OPEN_PAGES` in `shared/addresses.ts` instead, which gives it an address in each language, and in `scripts/pages.ts`.
- **A page that search engines may show.** Add it to `scripts/pages.ts` instead. The build writes one HTML file per public page, with its title, its card and its full address. Its text for people and agents that run no script comes from `scripts/plain.ts`.
- **The address of the site.** `SITE` and `routes` in `wrangler.jsonc`. `wrangler.redirect.jsonc` has it too, for the second Worker that leads `www.` and `pt.` there.
- **A new game, rank or server.** `shared/games.ts`. Its colours go in `index.html`, its pictures in `public/scene` and `public/ranks`, and its names in `src/i18n`.
- **A colour.** `index.html`. The colours are there because the first paint needs them.
- **A text or a language.** `src/i18n`. To add a language, copy `en.ts` and `legal.en.ts`, translate them and the entries in `changelog.ts`, and add a line to `UI_LANGS` in `index.ts`. The type check fails on a missing entry, and `test/i18n.test.ts` on an ignored argument. For Russian, Polish or Arabic, pick the plural with `Intl.PluralRules`. Archivo has no Cyrillic, Arabic or Korean letters, so those need another font.
- **A change that players notice.** Add an entry to `src/i18n/changelog.ts` in the same pull request, with `date: null`. Set the date on the day you deploy. Until then the page leaves the entry out, and `bun run deploy` stops. Tests, tools and clean-up get no entry.
- **A choice that the browser remembers.** `src/player/prefs.ts`.
- **The Discord server.** `DISCORD_URL` in `src/home/discord.ts`. While it is empty, nobody sees the invite or the link in the footer. The same file remembers in the browser who closed or used the invite. When you fill it in, add the invite to the browser storage part of both privacy texts. A test fails without it.
- **A reason to send someone back home.** `src/stage/problem.ts`, and its text in `src/i18n`.
- **A matching rule or weight.** `shared/match.ts`. `shared/time.ts` turns two players' hours into times they can both play. `shared/words.ts` finds the ranks, roles, mic, mode and platform in a sentence, and `shared/sayWeek.ts` the days and hours. The same file takes out what we never match on, so the worker does not save it as a wish. The tags players pick about each other after a game are `SAID` in `shared/protocol.ts`.

## Names

- **What has its own address ends in `Screen`.** So `AskScreen` is a screen, and `AskRank` is a step inside `QueueScreen`. `Stage` is the frame around the screens.
- **`src/routes` follows TanStack Router**, which reads the address from the file name. `$id` is a parameter, and a leading `_` adds no part to the address.
- **`src/i18n` uses the language codes of the browser**, such as `pt-BR.ts`.

`test/conventions.test.ts` checks names, text sizes, and that this file and `SCREENS.md` list every folder, worker file and address.

## Things to know

- Privacy, terms, contact, changelog and review cover the stage without removing it. `src/stage/Behind.tsx` keeps the disc, the live queue and the scroll place, so going back is instant.
- The search page has one column in the middle and no disc. A screen asks for that with `centred` in `useStage`. From 1400 px the details of a player stand beside the column, and below that they replace it.
- Controls come from [UI SDK](https://ui-sdk.dev/docs/react/llms.txt), which is still in beta.
- The title and the text on the home page must take the same number of lines in every language, so switching language moves nothing.
- The opening plays on the home and invite pages. Everyone sees it once per tab, and people who ask for reduced motion never see it. `src/disc/splash.ts` is the screen it starts on.
- A reload keeps the old page on screen until the whole new one can be drawn. The scripts in `index.html` hold the first paint for the app and the account, for at most 1.5 s. The home page does not wait that long when it knows its view: `src/home/lastVisit.ts` keeps in `sessionStorage` how many rows this tab showed. A late account then fills the list or the title that is already there, and never swaps one for the other. A screen that needs more at first keeps it in `sessionStorage`, as the disc, the stage and the search list do. `test/still.e2e.ts` fails when a part comes late.
- `public/_headers` says what the page may load. A script, picture or request from another site needs a change there, and so do the inline scripts in `index.html`, by their hashes. `test/abuse.test.ts` shows the new hash. `bun run dev` does not send these headers. To see a screen with them, run `URL=http://127.0.0.1:8787 bun scripts/shot.ts /` after a build.
- `src/routeTree.gen.ts` is written by TanStack Router. Do not edit it.
- `public/ranks` holds the rank emblems. They belong to Riot Games and Blizzard, so they are not in git, and ranks show without a picture in a fresh copy. Deploy only from a folder that has them, or the live site loses them. Valorant's came from valorant-api.com, League's from communitydragon.org, Overwatch's from Blizzard's site. Overwatch Emerald is missing: save it as `public/ranks/overwatch/emerald.webp` and remove the exception in `src/player/rankIcon.ts`.

## The worker, `worker/`

| File | What it holds |
| --- | --- |
| `index.ts` | Puts all routes together. It also answers the small ones: settings, players in a queue, who is signed in, contact. `fairUse` slows a player or an address that sends too much. |
| `auth.ts` | Signing in with Discord, the session, the age check and deleting an account. |
| `duos.ts` | Invites, and everything two players do after they meet. |
| `search.ts` | The saved search, the people it finds and the asks to play. |
| `near.ts` | Finds the best people for a search and reads as few rows as it can, because D1 bills each row. |
| `queue.ts` | The live queue, one Durable Object per game and server. |
| `admin.ts` | The review page of the owner. |
| `push.ts` | Browser notifications, also the one that tells the owner about an urgent report. |
| `count.ts` | Counts what happens on the site, without saying who. The privacy page lists it. |
| `people.ts` | Pauses, bans, deleting a player and the daily cleanup. |
| `facts.ts` | What a match sees about a player. Its numbers are promised on the privacy page. |
| `ai.ts`, `read.ts`, `triage.ts` | The call to a model, the comparing of sentences, and the sorting of reports. |
| `schema.ts`, `db.ts` | The tables, and the connection with a few pieces of SQL that many queries use. |
| `http.ts` | Refusing a request, checking a body and calling a server outside Cloudflare. |
| `redirect.ts` | A separate Worker that leads `www.` and `pt.` to the site. Deploy it with `bunx wrangler deploy -c wrangler.redirect.jsonc`. |

- **A new endpoint.** Add a `route` to the list in the file of its topic. Start with `yield* player` for a signed-in player, or `yield* adult` for one who passed the age check. To refuse, `return yield* new Refused('name', 400)`. A name without its own text on the page shows "Something went wrong. Try again.", so add a text when the player can do something about it.
- **A database change.** Edit `schema.ts`, run `bun run generate`, and read the new file in `migrations/`. Never edit a migration that is already there. `test/schema.test.ts` fails when the two differ.
- **Effect** is for work that can be refused, time out or be tried again, and for the routes. Code that only reads or writes our database is a plain async function, and a rule is a plain function.
- Queries that must succeed or fail together go in one `db.batch`. In a batch, two columns with the same name overwrite each other, so give each its own name with `.as()`.

## Tests, `test/`

| File | What it checks |
| --- | --- |
| `*.e2e.ts` | The API and the queue of a running server. `still` and `faults` open the page in a browser: nothing moves, and an error, a second press or a button that goes away leaves the player where they were. |
| `secrets.test.ts`, `queue.test.ts` | The rules that must never break, with random steps from `random.ts`. A failure prints the shortest steps that still break the rule. `RUNS=500` tries more. |
| `expiry.test.ts`, `noModel.test.ts` | What happens when time runs out, and when the model does not answer. |
| `numbers.test.ts` | The questions of `bun run numbers`, on made-up rows. |
| `rules.test.ts`, `words.test.ts`, `i18n.test.ts`, `conventions.test.ts` | The rules in `shared/`, what is read from a sentence, the texts in both languages, and names in the code. |
| `abuse.test.ts` | Limits on requests and reports, and what the page may load. |
| `alert.test.ts` | When the owner is told about an urgent report, and what the notification says. |
| `outside.test.ts` | How answers from Discord and from a model are read, and how a notification is signed. |
| `schema.test.ts` | The tables in the code against the migrations. |
| `release.e2e.ts` | The page opens by itself when some of its files arrive late, as they can right after a deploy. It needs a build. |
| `pages.test.ts` | What search engines and shared links see of each address. |

Add to one of these before you make a new file.
