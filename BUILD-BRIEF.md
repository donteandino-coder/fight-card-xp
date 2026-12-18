# Fight card XP: build brief

A phone web app for one kid (age 11, iPhone) and one parent (Dad). The kid is the fighter. Real-life tasks, location check-ins and chess earn XP. XP sets his level and rank. Purse coins buy rewards Dad pays out.

The starter code in this folder is a working prototype of the card, the rules and the parent controls. It was built for a Claude-hosted page, so its data layer (`claude.use("db")` in `app.js`) must be replaced. Keep `rules.js` as is: it is pure, tested logic.

## What has to be true

1. The fighter opens it on his own iPhone from a Home Screen icon. No Claude account.
2. Dad opens the same app on his phone and sees the same data within seconds.
3. A check-in only counts if the phone is really at the place.
4. Chess is inside the app, against a computer opponent that adjusts to him.
5. No ads, no chat, no strangers, no tracking beyond the check-ins below.

## Stack

- Static web app (HTML, CSS, plain JS modules), installable to the Home Screen (manifest + icons). Must be served over HTTPS, or iPhone will not give location.
- Hosting: GitHub Pages from Dad's GitHub account.
- Data and sign-in: Firebase (Firestore + Auth) on the no-cost plan, created under Dad's personal Google account, not a work account. Do not use Supabase's free plan: it pauses a project after a week of low activity. Dad signs in with email. The fighter's phone is paired once with a family code Dad generates, then stays signed in. The fighter never types an email or password.
- The repo is public (GitHub Pages on a free account requires it). Nothing personal goes in the code: no names, no places, no school. All of that lives in the database.
- Every entry is stamped with the server's time, never the phone's clock, so changing the date on the phone cannot re-open a daily task.
- Dad's view has a Back up button that downloads all data as one JSON file.
- Security rules: only the two paired devices' accounts can read or write this family's data. The fighter's account cannot write approvals, rewards, tasks, places, or settings.

## Location check-ins

- Dad saves places in his view: name, a pin on a map or "use my current location", radius (default 150 m), and the hours it counts (example: School arrival, weekdays 7:30 to 9:00).
- The fighter taps Check in. The app asks the phone for its position (`navigator.geolocation.getCurrentPosition`, high accuracy, 15 s timeout).
- It counts if the distance to the place is inside the radius plus the reported accuracy (cap the accuracy allowance at 100 m), and the time is inside the window. One per place per day.
- A verified check-in pays XP right away. No approval.
- If it fails, say why in plain words: too far, outside the hours, location is off, or the signal is weak. Offer "Send to Dad instead", which becomes a normal pending claim.
- Store only: place name, time, verified yes or no. Do not store coordinates or a location trail.
- School rule to design around: NYC public schools require phones to be stored for the whole school day. "Got to school" has to work at the door before the phone is put away, and "Left school" after dismissal. Set the radius and hours with that in mind, and never ask him to use the phone inside the building.
- Known iPhone risk: Safari treats location permission as short-lived and Home Screen web apps have had location bugs on some iOS versions. Build the location check first, as a one-screen test, and try it on the real phone from the Home Screen and from Safari before building anything else. If the Home Screen version fails, run the app in Safari.
- iPhone limits to design around: a web app can only read location while it is open and after the fighter allows it. It cannot check in silently in the background. Optional later step: an iOS Shortcuts automation on the fighter's phone ("when I arrive at school, open this link") that opens the app on a check-in screen, so arriving prompts the check-in.

## Chess

- Board and rules: chess.js for legal moves, and a touch-friendly board (tap a piece, tap a square; drag also works).
- Opponent: Stockfish compiled to WebAssembly, the single-threaded lite build, running in a Web Worker on the phone. No server.
- Adaptive strength: the bot has a rating. Start by asking the fighter's level (new, knows the rules, plays a lot). After each game move the bot toward a 50 percent score: up after the fighter wins, down after he loses. Below the engine's lowest strength setting, weaken it further with shallow search depth and a chance of picking the second or third best move.
- The fighter's rating: standard Elo update against the bot's rating (K of 32 for the first 20 games, then 24). Label it "Gym rating". It is not an official rating and will not match Chess.com or US Chess.
- Coach, after every game: run the engine over his moves, find the one or two moves that lost the most, show the position, his move, the stronger move, and one plain sentence on why. Let him replay from that position.
- Hint button during play: shows which piece to look at first, then the move. Using it halves that game's XP.
- Puzzle of the day from his own lost positions ("find the move you missed").
- XP rules, so it rewards getting better and not screen time. Chess is something he already loves, so playing pays little and studying pays more:
  - Finished game: 5 XP. No win bonus. Only the first 3 games a day pay.
  - Reviewed the coach's notes after a game: 5 XP, first 3 a day.
  - Solved the puzzle of the day: 10 XP.
  - New best rating, each 25 points above his lifetime peak: 40 XP and 15 purse. Dropping and climbing back pays nothing.
  - Chess feeds the Mind stat. Typical chess day: about 25 XP against about 85 from real-life tasks.
- Sparring ladder: ten named bot opponents at rising ratings, each with a short style note. Beating one for the first time is a logged win on his record.

## Game rules already in rules.js

- Level curve: 100 XP for level 2, then 50 more per level (250 for level 3, 450 for level 4).
- Ranks: Rookie (1), Prospect (3), Contender (6), Champion (10), Undisputed (15), Hall of Famer (22), Legend (30). At a solid pace that is about week 1, 2, 5, 10, 21 and 38.
- Four stats that level separately: Discipline, Mind, Body, Home.
- Two currencies: XP never drops. Purse is spent on rewards. Each level up adds a purse bonus (default 20).
- Streak: days in a row with an approved task, one forgiven miss per 7 days.
- Title fight: one task, a count, a deadline, a payout.
- Approvals: verified check-ins and chess count at once. Everything else waits for Dad.
- Cash rewards respect a monthly cap Dad sets.

Starter tasks, rewards and values are in `seed.json`. They are placeholders for Dad and the fighter to change together.

## Keeping it alive past the first month

- Fight night: every Friday the week's XP becomes a fight against a named opponent with a health bar. Each approved task that week was a punch. Beat the opponent's number and he wins that week's belt. The opponent's number is his own average of the last three weeks plus 5 percent, so he is always fighting himself.
- Dad's card: Dad has his own short card (his workouts, his study blocks) and a weekly head-to-head score against the fighter.
- Corner messages: Dad writes short notes ahead of time. Each unlocks at a level, a rank or a streak.
- Gear: gloves, robe, ring walk colors and a belt case unlock by rank. Cosmetic only.
- Fighter's pick: each week he adds one task of his own and proposes its value. Dad approves it.
- Mastered: a task done 25 times in 30 days can be retired to a Mastered wall with a one-time payout. It stops paying after that. The card should get shorter over time, not longer.
- Seasons: every 12 weeks the season record resets and a new one starts. Lifetime level and rank stay.

## Build your fighter (first screen, done together, about 10 minutes)

The fighter answers these on the phone with Dad next to him. Big buttons, one question per screen, mostly taps. Answers set the starting values. Nothing is graded.

1. Fighter name: type it.
2. Pick two colors: tap swatches.
3. Swipe each task card into one of three piles: Would do anyway / Only for points / Ugh.
   - Would do anyway: earns rank and stats, no purse.
   - Only for points: small purse.
   - Ugh: bigger purse.
4. Pick your top 3 prizes from a list of pictures, plus one blank he can fill in.
5. Two price checks with a slider from 1 to 10: "Making your bed is worth __ points." "Reading 20 minutes is worth __ points." Dad's values start halfway between his and the defaults.
6. If you miss a day, what should happen? Nothing / Lose the streak / One free miss a week.
7. What would make you quit? Tap all that apply: Too many tasks / Prizes too far away / Dad forgets to approve / Gets boring / Too many tests. These show on Dad's screen as things to watch.
8. What goes on Dad's card? Pick 2: workout, no phone at dinner, read with me, cook dinner, his own pick.
9. What do we call the app? Pick or type.

Repeat questions 3, 4 and 7 every 12-week season. Give 10 XP for each real bug he reports, and one rule-change vote a month.

## Reward rules (why the economy is shaped this way)

1. Sort before paying. Tasks in the "would do anyway" pile earn rank, stats and coaching, never purse.
2. Chess and boxing are things he already likes. They pay in rank, titles and gear. Purse only for milestones.
3. Surprise bonuses beat promised ones for things he likes. Dad's bonus button is for after the fact.
4. Big payouts go to getting better (a camp finished, a rating peak, a book exam passed), not to showing up.
5. XP never comes off for bad behavior. The app is never used as a punishment.
6. Cash shrinks each season: start at the cap, step it down, swap in activities.
7. One no-points day a week. If he still does things that day, it is working.

## Fight camp (boxing)

Schedule: Saturday and Sunday with Dad, Friday on his own after school. That is the base of 3. Days 4 and 5 are his choice, on any two of Monday to Thursday, in one of two slots:
- Morning: at the gym 7:00 to 7:15, then school.
- After school: only on a day with no real after-school activity. Real means band, drama, chess club or similar, which Dad lists in settings. The app hides the after-school slot on those days.

Every boxing check-in is location-verified at the gym. No sparring and no head contact; the app never offers a sparring task.

Pay:
- Days 1 to 3: rank and Body stat only, no purse (he already goes).
- Day 4 in a week: Camp bonus, 40 XP and 20 purse.
- Day 5 in a week: 60 XP and 30 purse more, plus a Full Week badge.
- Camp: 4 weeks. Weeks 1 and 2 count as full at 4 days. Weeks 3 and 4 count as full at 5 days. This ramps him up slowly.
- Finish camp with at least 3 full weeks: the big reward, picked by him from a list Dad sets (live fight tickets, new gloves, a private lesson with a coach).
- Never more than 5 boxing days a week. The app will not log a 6th, and at least one full day off is required.
- Morning slot: the app shows a bedtime reminder the night before. He needs 9 or more hours of sleep before a 7 am session.

## Book tests

Dad enters the assigned book, page count and edition. Only Dad's assigned books get tests. Books he picks himself go on a shelf with no test and no purse.

- Checkpoint 1 at one-third and checkpoint 2 at two-thirds: 5 multiple-choice questions each, written for an 11-year-old, about what happened and who did what. Pass at 4 of 5. Retake the next day with new questions.
- Final exam, open book, unlocked when he taps Finished: 10 questions. 6 multiple choice; 2 "find the page" questions where he types the page number that proves the answer; 2 short answers of 2 or 3 sentences that Dad grades with a simple 0, 1 or 2. Pass at 80 percent. Retake after 48 hours with new questions.
- Payout scales with page count: 1 XP and 0.5 purse per page on passing the final, plus a book badge. Checkpoints pay 20 XP each.
- Questions are written by Claude from the book's known content and stored in the database. Dad spot-checks them. The book's own text never goes in the app.

## Dad's view

Approve or decline claims, mark rewards given, give a bonus, edit tasks, rewards, places, cap and title fight, see the week at a glance (XP by day, check-ins made and missed, chess rating trend).

## Look

Boxing fight poster: yellow stock, black and red ink, cream panels with hard shadows, Anton for display type. Keep the section names: Main event, Tale of the tape, Today's card, Judges' table, Purse window, Title fight, Fight record, Dad's corner. Add: Chess gym.

## Build order

1. Location test page only. Prove a verified check-in works on the real iPhone.
2. Repo, hosting, Home Screen install. Card runs with local data.
3. Database, pairing, security rules. Two phones in sync.
4. Places and verified check-ins. Use it for a week before adding more.
5. Chess board and engine, then rating and XP, then the coach.
6. Build your fighter setup, fight camp, book tests.
7. Fight night, Dad's card, corner messages.
8. Dad's weekly view, gear, Mastered wall, seasons.

Test each step on a real iPhone before moving on.
