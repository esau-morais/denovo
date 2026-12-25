type Page = [title: string, sections: [heading: string, body: string][]]
export type Pages = { updated: string; privacy: Page; terms: Page }

const en: Pages = {
  updated: 'Last updated 25 December 2026.',
  privacy: [
    'Privacy',
    [
      [
        'Who we are',
        'denovo is run by one person in Brazil, not a company. That person decides how your data is used and is its controller under data protection law. For anything about your data, including requests to the person in charge of data protection, use /contact. You do not need an account.',
      ],
      [
        'What we keep',
        'Your Discord user ID and username, when you joined and last signed in, and when you confirmed you are 18 or older.\nWho you were paired with, for which game and server, and how you were paired.\nYour answers to "play again?", what you tapped about how they played, session times you suggested or agreed on, and invite links.\nIf you save a search: your game, server, mode, rank, role, languages, mic setting, time zone and the sentence you wrote, and the times, filters and platform if you set them. We also keep which parts of it other players meet.\nWho you asked to play, who asked you, for when, and how it ended. Who you hid from your list.\nFor pairs we made, how alike the two of you were in rank, mic and language, and how well you fit what the other asked for, as numbers. We use this to improve the matching.\nIf you turn on notifications, the address your browser gives us for sending them.\nThe in-game name you typed for a pair or an invite, if you hid your Discord.\nReports you send or receive, with any text written in them.\nMessages sent through /contact, with the reply address if you give one, and your account if you are signed in.\nHow often things happen on the site: a visit, a sign-in, an invite, a search and whether it found someone, joining the queue, a match, leaving without one, and how long the wait was. Each count has the time and, where it applies, the game, server and mode. If you came from a link we posted, it has a word for that link. It never has your name, account, IP address or anything you wrote.\n\nDiscord signs you in. We do not keep your password or your Discord access key, and we do not ask for your email, friends, servers or messages.',
      ],
      [
        'How we match you',
        'We use your game, server, mode, rank, role, language and mic setting, together with what past duos said about you and what you said about yours. The live queue drops them when you leave it.\nA saved search also uses your times, your filters and your sentence, and works while you are away. Code reads the ranks, roles, times, mic, mode and platform in the sentence and sets them as filters you can change. If you look for someone online, the live queue uses the same search. It ends after 14 days, when you delete it, or when you keep a duo in that game. Then we delete the sentence.\nAn AI model running on Cloudflare reads your sentence next to those of up to 20 players who could play with you. It gets the sentences and what past duos said, without names, ranks or accounts. It tells us which parts fit. It does not rate people, and code decides the order.\nWe do not match on gender, age, nationality, skin colour, religion, sexuality, health or looks. Please leave such things out, about yourself too. If you ask for one, we show you the part we ignored.',
      ],
      [
        'Why we may use it',
        'To give you the service you asked for: signing in, matching, searches, answers, invites, session times and notifications you turned on.\nBecause we and other players have a legitimate interest in a safe site: reports, bans, queue pauses, the play again count, what past duos say, warnings about confirmed reports or new Discord accounts, not matching the same two people twice, and protection against abuse. Also counting how the site is used, to improve it.\nTo meet legal duties: privacy requests, reports about minors and lawful orders.\n\nWe do not ask for consent for these, and we do not use your data for ads.',
      ],
      [
        'What others see',
        'Before you both accept, a possible duo sees your rank if you gave one, role, mic, the languages you both speak, and times when you can both play. They never see your sentence. They see which parts of their own sentence you meet, go against or did not mention, so they can guess some of what you wrote. They also see the year your Discord account was made, or its age in days if it is under 30 days old.\nAfter five answers about you, they see how many of those times the person would play with you again. When three different duos tap the same thing about how you played, they see that too, without names.\nIf a person read a report about you and confirmed it, they see the reason for six months. You see it as well, on the home page, and you can appeal at /contact.\nAfter you both accept, they see your Discord username and a link to your profile. If you turned on "Hide my Discord", they see the in-game name you typed instead, until you choose to show them your Discord.\nAnyone who opens your invite link sees that same name, the game and the server.\nIf you join a duo as the third player, the partner of the person who invited you sees that name first. They then decide whether you see theirs.\nIf you ask someone to play, they see that someone asked, the time and the same facts, without your name. If you say no to a request, or hide someone from your list, we do not tell the other player. Someone you hid can still ask you to play.\n\nWe never show who answered, tapped or reported what.',
      ],
      [
        'Automatic steps',
        'The matching is automatic. The filters you both set decide who can appear. The order depends on rank, times, mic, language, what each of you asked for, what past duos said and how many requests a player already received. You can ask a person to look at a result at /contact.\nIf three different players we matched you with report you within 30 days, your access to the queue and searches pauses by itself. It also pauses after one report that you may be under 18, until a person reviews it. You can ask a person to review it at /contact.\nIf a report has text, we hide links, emails, phone numbers, handles and Riot IDs that we can detect. Some details, such as names, can get through. An AI model running on Cloudflare then helps order the review list. A person makes the decisions.',
      ],
      [
        'Who else gets data',
        'Cloudflare hosts the site, the database and the AI model. It processes your IP address to deliver and protect the site and to limit spam and floods. We do not store your IP address.\nDiscord handles sign-in. Google receives the session time only if you tap "Add to Google Calendar".\nIf you turn on notifications, they go through the push service of your browser, run by Google, Mozilla, Microsoft or Apple. It learns that denovo sent something and when, not what it says. Ko-fi handles donations under its own rules.\nAuthorities get data when the law requires it, including signs of abuse or grooming of a child.\n\nWe do not sell data. There are no ads, and nothing follows you across the site or to other sites.',
      ],
      [
        'Other countries',
        'We are in Brazil. Cloudflare and Discord are US companies and may process data in the United States and other countries. We send it only so the site can work. The European Union has recognised Brazil as giving adequate data protection.',
      ],
      [
        'How long',
        'Account, pairs and answers: until you delete your account, or after 24 months without signing in.\nSearches: at most 14 days.\nRequests to play, and who you hid: 44 days. The details of the other player go when the request ends, or within a day of it running out.\nThe address for notifications: until you sign out in that browser, or your browser cancels it.\nReports: 12 months. A report that you may be under 18 stays longer if no person has reviewed it yet.\nContact messages: 6 months.\nCounts of what happens on the site: 3 months.\nIf you were banned, or said you are under 18: a scrambled copy of your Discord ID, so the same account cannot join again. We keep it while the ban stands, or for 12 months after the age answer.\nInvite links stop working after 24 hours and are then cleared out.\nDeleted data can stay in database backups for up to 30 days.\n\nWe may keep something longer if a law, an order or an open legal dispute requires it.',
      ],
      [
        'Deleting your account',
        '"Delete my account", in your profile, removes your account, searches, requests, pairs, answers, invites and the reports you sent. Two kinds stay, without your account details: a report that a player may be under 18, if no person has reviewed it yet, and a report we marked as evidence. We keep the first until someone reviews it, and then as long as other reports. The second has no set end date. Reports others sent about you stay for up to 12 months, without your account details. If we close denovo, we delete the data unless a law makes us keep it.',
      ],
      [
        'Your rights',
        'You can ask to see, copy, fix or delete your data, to know who received it, to object to or limit a use, and to have an automatic step reviewed. Use /contact. We may ask you to show the account is yours. We answer within 15 days.\nYou can also complain to your data protection authority. In Brazil that is the ANPD.',
      ],
      [
        'Cookies and browser storage',
        'One cookie keeps you signed in for 30 days. Another lasts 10 minutes during Discord sign-in. Your browser also stores the page language, the languages you speak, queue choices, the sentence and times of your search, in-game names you typed and whether you saw the opening animation. Until you close the tab or sign out, it keeps your last screen too, so that a reload does not flash. All of this is needed for things you ask the site to do. None of it tracks you.',
      ],
      [
        'Changes',
        'When this page changes, we update the date. We announce important changes on the site before they apply.',
      ],
    ],
  ],
  terms: [
    'Terms',
    [
      [
        'The service',
        'denovo helps two players meet for Valorant, League of Legends, TFT or Overwatch. It is run by one person in Brazil. By using it you agree to these terms.',
      ],
      [
        '18+ only',
        'You must be 18 or older. We ask your date of birth once and do not save it. We do not check documents, so we rely on your answer and on reports. We remove accounts of anyone younger. If you think a player is under 18, report them or write to /contact.',
      ],
      [
        'How to behave',
        'No harassment, threats, hate or sexual messages.\nNo cheating, paid boosting, account selling or account sharing.\nNo selling, advertising or scams.\nNo false rank, false in-game name, false reports or new accounts to get around a ban.\nFollow the rules of Discord and of your game.',
      ],
      [
        'People you meet',
        'We introduce players. We do not check who they are, and we do not watch your calls or chats. You choose who to talk to and play with. Do not share passwords, documents, money or your address. If someone is in danger, call the police. In Brazil, abuse of children can also be reported on Disque 100.',
      ],
      [
        'Reports and bans',
        'A report ends the pair. If three different players we matched you with report you within 30 days, the queue and searches pause until a person clears it or the reports are older than 30 days. One report that a player may be under 18 also pauses the account until a person reviews it. If a person confirms a report, the players you match with see its reason for six months. A person may also ban an account that breaks these terms. Ask for the reason or appeal at /contact. You will get an answer from a person.',
      ],
      [
        'Cost',
        'denovo is free. Donations are optional, help pay for running the site and give no advantage.',
      ],
      [
        'Changes and closing',
        'You can stop and delete your account at any time. We may change the site or close it. We will try to give notice on the site. When these terms change, we update the date and announce important changes before they apply.',
      ],
      [
        'Responsibility',
        'We cannot promise that you will find a duo, that players are honest or that the site is always up. We do not control what players do or say elsewhere. We remain responsible wherever the law makes us responsible, and nothing here removes your rights as a consumer.',
      ],
      [
        'Law and courts',
        'Brazilian law applies. As a consumer you can bring a case where you live. If your country gives you protections that cannot be waived, you keep them.',
      ],
      ['Contact', 'Use /contact for questions, appeals, privacy requests and reports about minors.'],
    ],
  ],
}

export default en
