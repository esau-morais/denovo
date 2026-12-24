# denovo

denovo finds a duo for Valorant, League of Legends, TFT and Overwatch. It is for players 18+ in every country, free to use and cheap to run.

Read [docs/STRUCTURE.md](docs/STRUCTURE.md) before you change code. [docs/SCREENS.md](docs/SCREENS.md) has the name, address and states of every screen. [docs/OPERATE.md](docs/OPERATE.md) covers Discord sign-in on your computer, server tests, deploy, settings and moderation. [docs/drawings/CREDITS.md](docs/drawings/CREDITS.md) says how to edit the README pictures. If there is an `AGENTS.local.md`, read it too.

## Product

- Never show or hint that someone said no. Never show a player's name or text before both agree to play. `test/secrets.test.ts` plays random stories against both rules, so add every new action to it.
- Never let people search or filter by gender, nationality or age.
- Riot forbids our own skill rating and looking up a player who did not opt in. It gives no ban data, so never show any.
- Players type in their own rank, so never say that it is checked.
- The text promises only what the live site does today. Do not show a button for something that is not built.
- A model may sort and compare, but it never decides who may play.

## Work

- Do not commit, push or deploy unless you are asked to.
- Work that edits files or takes more than about 15 minutes goes to a new linked T3 thread. Use a subagent only for read-only lookups and reviews. Small fixes: do them yourself.
- Before you hand work back, run `bun run verify`. After a change to a screen, also look at it with `bun scripts/shot.ts <address>`, which saves it at four widths in both languages.
- Games change their ranks, roles and modes each season. Take them from the game's official site, not from memory.
- When someone corrects you, turn it into a test or a lint rule in the same turn. Add a line here only if no check can catch it.

## Look and text

- The page is always dark. Each game has its own palette, taken from the game's own site. The name and the disc stay yellow.
- Avoid sections that all look alike, one text style everywhere, long pages, boxes around nothing, disclaimers, the same thing said twice, and required fields that are not needed.
- A page packed with controls overwhelms people, even when it is short. Keep on it what its one task needs. What is about the player goes on `/profile`.
- Nothing shifts when someone picks an option, changes the language or loads the page again. A click never waits for a picture or an animation.
- Text is short and uses the words players use. Write the Portuguese by itself, not as a translation.
- Chrome on Windows draws the disc and its shadow differently, so look at them there too.
