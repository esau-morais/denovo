# What a player sees

Use these names when you talk about the page. Text in quotes is on the screen, and its Portuguese has the same key in `src/i18n`.

To save a picture of any address below at 320, 390, 768 and 1440 px in both languages:

```bash
bun scripts/shot.ts '/queue?data=demo' --click 'Platinum 2'
```

It needs `bun run dev`. It prints the path of one picture with all eight, and fails when the page scrolls sideways or logs an error. `?data=` fills the page with made-up data: `demo`, `worst` (long names, big numbers), `empty` or `one`. Without it you are the test player `shot`, and `--as new-kai` is one who has not passed the age check. `--out` signs you out. It takes about 20 seconds, and `--wait 11` makes that two minutes.

## On every screen around the disc

- **The disc** is the gold 3D piece. The search page does not have it. It shows "?" while something is open and turns over to "!" when a player is found. On a duo it shows both names and the session number.
- **The scene** is the background in the colours of the game.
- **The header** has the name denovo, the language switch, your name, which opens your profile, and "Review" for the owner.
- **The notice** is the box above the title of the home page. It says why you were sent back there.

## Screens

| Name | Address | Parts and states |
| --- | --- | --- |
| Home | `/` | The setup form: game, server, mic, mode, role. "Find a duo", "Invite someone you just played with". The footer. |
| Public pages in Portuguese | `/pt`, `/pt/privacy`, `/pt/terms`, `/pt/contact`, `/pt/changelog` | The address decides the language of a public page, and the language switch opens the other address. `/` leads to `/pt` when Portuguese was picked, or when nothing was picked and the browser is in Portuguese. |
| Home, signed out | `/`, `--out` | The button says "Continue with Discord", and "Hide my Discord" stands under it. Below the form come the question "Play with them again?", which sends nothing, and the FAQ "Before you sign in". |
| Home with plans | `/?data=demo` | "Your duos and searches" stands above the form: three rows on a phone, four on a computer, and "Show all" opens the rest in a dialog. Rows that wait for your answer come first, in the colour of the game with a filled arrow. A search has a bin that deletes it. |
| Discord invite | `/?data=demo` | A pill at the top of the home page with "Join" and a close button. It shows once two players both said yes, until it is closed, or until the next visit after "Join", and only when `DISCORD_URL` is set. |
| Home, account late | `/` | A tab that had a list shows its heading and empty rows of the same height. If the list is empty now it says "Nothing here right now.", if it got longer "Show all" opens the rest, if the sign-in ended it leads to Discord, and if no answer comes it offers another try. A tab that had none shows the title, and a list that turns up opens with a button under it. |
| Age check | `/`, `--as new-kai` | "When were you born?" takes the place of every screen until it is answered. |
| Search | `/queue?data=empty` | "Who do you want to play with?": your rank, which opens your profile, the sentence with "Search" inside it, your hours, your filters, and the switch "Find someone online". "What is your rank?" comes first when it is missing. |
| Hours | `/queue`, click `Any time` | Opens from the search. A popover on a computer, a sheet on a phone. |
| Filters | `/queue`, click `Filters` | Opens the same way: rank, role, mic, mode, platform for Overwatch, and languages with "More languages". |
| Search results | `/queue?data=demo` | Under the switch: up to three people, the requests you sent, and "Hidden (2)". `one` shows "Nobody like that yet" and which filter to remove. |
| Person | `/queue?data=demo`, click `Platinum 2` | One of those people: "Ask them to play" with three times, "Another time", which opens the time picker, and "Hide". It stands beside the list from 1400 px, and takes its place below that. |
| Hidden row | after "Hide" | The row stays where it is and says "Hidden" with "Undo", until the next search. |
| Offer | `/queue?data=worst`, `--wait 11` | "Player found" from the switch "Find someone online": "Accept", "Skip" and the countdown, which stay on the screen while the text scrolls. After "Accept" it says "Waiting". |
| Request | `/ask/$id`, `/ask/k1?data=demo` | "Someone wants to play with you.": "Play", "Another time", "No". |
| Duo, playing | `/duo/$id`, `/duo/d2?data=demo` | "You and leo": "Open on Discord", then "Play with them again?". When a first time was agreed, it shows that instead of the question. |
| Duo, no name yet | `/duo/w6?data=worst`, `/duo/w7?data=worst` | They hide their Discord and have not typed their in-game name, so it says "???". `w7` is the other side: "What is your Riot ID?". It is asked here and for an invite link, never before a match. |
| Duo, rating | after that answer | "How did they play?" with words to tap. |
| Duo, waiting | `/duo/w5?data=worst` | "Your yes is saved." |
| Duo, kept | `/duo/d1?data=demo` | The title is the next time: one to suggest, theirs (`w2`), yours (`w3`), agreed (`w4`, and `w9` without a name yet) or now (`w8`), all but the first with `?data=worst`. Each has one filled button. "..." holds the rest: "Another time" once it is agreed, "We are playing" before it is time, "Invite a third player", "Show my Discord" and "Save image". |
| Duo, third player | `/duo/w1?data=worst` | "invited": you decide whether a third player joins. |
| Share link | `/share`, `/share/$duo` | "Send them this link.", or "Send this to player 3." when it is for a duo. |
| Invite | `/i/$code` | What the other person opens: "wants to duo with you." or "invited you to a trio." `/i/nothing` shows an expired link. |
| Sheets | `/privacy`, `/terms`, `/contact`, `/changelog`, `/review` | Plain pages over the stage, without the disc. `/changelog` is "Changelog" or "Novidades": what changed, by day, newest first. `/review` is for the owner. |
| Profile | `/profile` | Your Discord name with "Hide my Discord" and the in-game names you typed, your rank in each game, "Notifications", "Sign out" and "Delete my account". A player who has not passed the age check can open it too. |
| No such page | `/$` | Any other address leads home with the notice "That page does not exist." |

"Another time" opens **the time picker** on a duo, a request and a person: a month, the hour in half hours, "Cancel" and the button that sends it. It is in the middle of the screen on a computer and a sheet on a phone.

"Open on Discord" also copies their Discord name, because Discord does not promise that a profile opens for two people without a server in common. A player who hides their Discord shows a button with their in-game name instead, which copies it.

"Report or block", with a flag, is at the bottom of every duo except the one for a third player. It is also on the screen that asks for your in-game name after a match. It opens a dialog over the page.

`/?login=blocked` and `/?login=failed` show two of the notices. The others need the state itself, such as a paused account.
