# Run, test, deploy and moderate

The [README](../README.md) has the short version of how to run and test denovo.

## Sign in with Discord on your computer

Add `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` to `.dev.vars`. In the Discord app, open OAuth2 and register `http://localhost:5173/auth/callback`.

Before you run `bunx wrangler types`, also add `OWNER_DISCORD_ID`. Wrangler takes the names of the secrets from `.dev.vars`, and drops the ones that are not there.

`/?data=worst` shows the screens with long names and big numbers.

## Test

`bun run verify` checks the format, lint and types, and runs the unit tests. `bun fmt` and `bun lint --fix` fix what they can.

`test:server`, `test:still`, `test:faults` and `scripts/shot.ts` also need Chrome or Chromium on your computer.

### With a server on its own

Run `bun run dev` once, because it builds the page and creates the local database. Stop it, since both use port 8787. Then start the server in one terminal:

```bash
bunx wrangler dev --local --infer-origin-from-routes=false --var OFFER_MS:6000
```

Run the tests in another:

```bash
URL=http://127.0.0.1:8787 bun run test:server
```

They send three contact messages, so wait a minute before you run them again.

### With `bun run dev`

```bash
bun run test:still    # fails when something moves after a click or a language change
bun run test:faults   # fails when an error or a second press loses the player's place
bun scripts/shot.ts '/queue?data=demo'   # saves a screen at four widths in both languages
```

### Without a server

```bash
bun run simulate   # runs the matching rules on made-up players
```

## Deploy

```bash
bun run golive
```

It opens the Cloudflare sign-in, creates the database, deploys to a free `workers.dev` address and then asks for a Discord client ID and secret. It prints the redirect address that the Discord app needs. You can stop and run it again, and it skips what is already done.

`wrangler.jsonc` holds the values of denovo.lol. To deploy your own copy, change these first:

- Set `database_id` to `00000000-0000-0000-0000-000000000000`, so that `golive` creates your database.
- Delete `routes`, which holds the domain. `golive` then sets `SITE` to your address.
- Empty `DISCORD_CLIENT_ID` and `DONATE_URL`.

After that, `bun run deploy` ships changes. It first runs the checks, the unit tests and the server tests, and it refuses while `DEV_LOGIN` is set on the live site or an entry in `src/i18n/changelog.ts` has no date. `bun run deploy --dry` stops before anything goes live.

## Settings

| Name | Where | What it does |
| --- | --- | --- |
| `SITE` | `wrangler.jsonc` | The address of the site, which notifications open |
| `DONATE_URL` | `wrangler.jsonc` | Shows a donation link |
| `AI_MODEL` | `wrangler.jsonc` | Any text model on Cloudflare Workers AI. It sorts reports. Leave it empty to turn that off |
| `OWNER_DISCORD_ID` | secret | The Discord user ID that can open `/review` |
| `VAPID_KEY` | secret | Signs browser notifications. `bun run golive` creates it. If you replace it, everyone has to turn notifications on again |

`worker/read.ts` names the model that reads what players look for. Both models share the free 10,000 units a day. When they run out, searches still work and are ordered by hours, rank and language alone.

## Moderate

Sign in with the owner's Discord account and open `/review`. It lists reports and contact messages, urgent ones first. You can:

- clear a report
- confirm a report, so the player's matches see the reason for six months
- ban or unban a player
- keep a report as evidence past 12 months

An urgent report, or a contact message about a player under 18, sends a notification to every browser where the owner turned them on. `/review` has the button. The first one comes at once. For 10 minutes after it, or until the owner opens `/review`, new ones stay quiet. A check every 30 minutes then sends one notification that says how many are waiting. It has no name and no report text.

A player is paused after reports from three different partners from the queue or a search within 30 days. That pause ends when a person clears the reports, or when they are 30 days old. One report that a player may be under 18 also pauses them, until a person reviews it, even if its sender deletes their account. If you cleared a report and the same sender reports the same player again, that report is on the list but does not count for a pause. A first report for being under 18 always counts. `worker/people.ts` holds these rules and the daily cleanup. If you change a period there, change the privacy page too.
