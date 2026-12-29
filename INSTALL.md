# Installing and using Cosmo

How to install it, what every screen does, where your data is, and how to work on it. For a first look with pictures, see the [README](README.md).

## Install

Cosmo is an app for Windows 10 and 11, and for Android phones from Android 11 on.

**On Windows:** **[Download it](https://github.com/dan-gsh/cosmo/releases/latest/download/Cosmo-Setup.exe)** and double-click it. Windows doesn't know Cosmo yet and will warn you: choose **More info**, then **Run anyway**.
Accept the [terms and conditions](https://cosmo-gate.vercel.app/terms), choose the folder, and tick whether you want a shortcut on the desktop and in the start menu. It needs no administrator.
Cosmo always gets a folder of its own, called Cosmo, inside the one you choose. Don't keep anything else in it: an update and the uninstaller remove the whole folder.
From version 1.1 on Cosmo updates itself: it fetches a newer version in the background, says so on Today, and installs it when you close it, but never while a block or a test
is running. Settings has a switch for that, and at the bottom a button that looks for a newer version right away.
A newer installer goes over the old one just as well, however many versions lie between. Your data stays, also when you uninstall Cosmo.

**On Android:** open **[Cosmo.apk](https://github.com/dan-gsh/cosmo/releases/latest/download/Cosmo.apk)** on the phone and tap it once it is there. Android asks whether your browser may install apps: allow it, then tap **Install**.
Cosmo fetches newer versions over Wi-Fi, and Today then has a button that installs them. The phone and the computer each keep a record of their own.
To move yours, use **Export everything** on the one and **Import** on the other: what was there before gives way to it.
Uninstalling Cosmo deletes its data on the phone. The daily copies in `Documents` stay, and **Import** takes one of them. In `Documents` Cosmo sees only the files it wrote itself since it was installed.

**To propose a change:** press **Fork** on GitHub to get your own copy, let your Claude make the change there, and open a pull request. It reads [AGENTS.md](AGENTS.md)
by itself, with all it has to know. Before the next change press **Sync fork**.

To work on Cosmo or to make the installer yourself you need [Node.js](https://nodejs.org) 24 or newer. In a terminal:

    npm ci
    npm start        the app from the source
    npm run demo     a made-up year of study to look around in, in your browser
    npm test
    npm run app:try  the app as people get it, but under another name and without an installer, in dist/try
    npm run app      makes the installer, in dist
    npm run apk:try  the Android app under another name, CosmoTry.apk in dist, to copy to a phone

None of these but the installer touches a Cosmo you have installed: they have data, a port and a name of their own. From the source the data is in the project's data folder.
For the Android app you also need Java 17 or newer and three of Google's Android tools, in the folder that `ANDROID_HOME` names, or else in `cosmo-android` in your user folder:
`build-tools/36.0.0`, `platforms/android-36` and, to install over a cable, `platform-tools`. `node tools/android-runtime.mjs` fetches Node for Android, once.
In a browser, `/?phone` behind the address shows what a phone does differently.

Don't try the installer out on a computer with a Cosmo in use: it takes the same place. GitHub does that whenever the app changes (`tools/try-installer.ps1`).

## Every day

Everything daily is on one screen, **Today**.

1. **Pick task from scheduled list**, and the clock starts:
   - **Notes**: the ones you are closest to forgetting, with how much of them is left and the curve of that memory. Those after them follow once
     they are on your list.
   - **Lecture**: a playlist, with how long to watch today. It asks which topic the lecture is about, and the time counts for that topic. The video
     plays below the timer.
   - **Book**: with the pages for today. It asks for the topic too.
   - **PYQs**: those you tried before that are due to be solved again, or a topic you choose.
2. A block is 90 minutes, then there is a 5 minute break. **Stop** when you are done, and say how it went. After a lecture: whether you
   made notes. After notes: how well they came back, from 1 to 10. After questions: how many you solved, and how many were right.
   After a book: the pages, and whether to review your notes on it tomorrow.

A playlist or a book with a finish date gets its part of every day. The others share what is left of the day you aim for once the notes are
done, each by the time it still takes. Notes never take more than half of it.

**Add task** puts something else on today's list: choose playlist, notes, book, PYQs or other, then the topic it covers. New playlists (paste the YouTube
link) and new books are made there as well. ▶ or its number starts it.
**Other** asks whether it is a lecture outside YouTube, such as a class. Then it counts as the topic's lecture time. Anything else you do for a topic only shows in
the topic's history and in the log of that day: it is in no hours, not in Stats, and grows no tree.
Did something without the clock? ✓ writes it down.

## Playlists play in Cosmo

Start a playlist, and below the timer is the video you were on, at the second where your last session stopped. If that one was finished, it is the
next in line.

- **The clock follows the video's progress bar.** Pause one, and the other pauses too. Only playing time counts: not loading, not advertisements.
- When a video ends, the next one follows by itself, in full screen too. A sitting is about the one topic you chose for it.
- Study time is real time. An hour of video at 1.5× is 40 minutes of study, and brings the playlist an hour further. The speed you choose in the
  player is kept for the playlist.
- What you skip doesn't count. What you watch again counts as study, but not as progress.
- When the time is over the bell rings, and the break comes when the video ends or when you pause it.
- On another tab the video goes on in the corner. If the browser crashes, Cosmo knows where you were to about five seconds.
- The playlist's own page (click its name) lists the videos with what you watched of each. Click one to play it.

Hours logged without the player count from the first video on, as do those of playlists typed in without a link. If YouTube doesn't let a video be
played outside its own site, Cosmo says so, and you watch it there with the clock by hand.

## Every topic has four parts, each with its own time

- **Lectures**: the hours you watched, from a playlist or anywhere else.
- **Book**: the hours you read, and which pages.
- **Notes**: the hours you reviewed them, how well you remember them, and when they are due.
- **PYQs**: the hours you solved questions, one by one, with the clock or in a mixed test; how many, and how many were right.

Every minute counts once. A question's time goes to its own topic, also in a mixed test, answered or not. The rest of a block goes to the topic the block is on. With
mixed questions the rest, such as reading solutions, counts for your day but for no topic. Click a day in the forest's calendar to see where its time went.

**Syllabus** lists the subjects, with a bar for each topic: as tall and as green as you remember it. A subject opens its own page: its topics,
the colour of each, when you last reviewed it and when it is next. Click a topic for the rest: the time of each part, how the memory of
it fades, your notes and a link to them, and a button to put any part on today's list.

One session is about one topic and one of its parts.

| Key | On Today | While the clock runs |
|---|---|---|
| `1`–`9` | start that pick | |
| `a` or `/` | add a task: then `1`–`5` for its kind | |
| `1`–`9`, `0` | rate a review, `0` is 10 | |
| `a`–`d`, `Enter`, `←` `→` | in Practice and in a test: choose, check and go on, move | |
| `Space` | | pause, go on: the video too |
| `d` | | note a distraction |
| `+` `−` | | five minutes more or less |
| `n`, `f` | | background noise, full screen |

`Ctrl` with `+`, `−` and `0` makes everything larger, smaller, and as it was.

## Practice

GATE questions from 1987 to 2026, by subject and topic, one at a time: 3,795 of them, each with its year and difficulty.
Choose the options (`a` to `d`, or a number to type), press Enter to check, and Enter again for the next. The clock only counts up.
402 of them have no answer to check, nearly all written questions from before 2003. Solve those on paper, look at how they are solved,
and mark yourself: Solved or Failed.
Sort them by year or difficulty, or show only those you never tried. **Incorrect** lists what you got wrong and haven't solved since: the latest mistake first, with
the day each one comes back. The last try decides whether a question counts as solved.

Practising counts as study: a sitting on a topic is a session, with its time, how many you solved and how many were right. So it shows in
your hours, in the topic's PYQs, and in Stats. While the focus clock runs on PYQs, the time is the clock's and only the results are added. A question
of another topic takes its own time along to that topic.
Beside each subject and topic stands how many you solved / got wrong. A topic also says how much was right, and when you last practised it.

### Questions come back

Every question you try comes back, on the day the model behind your [reviews](#reviews) works out. Today then says “12 to solve again”, for example: a click starts the
clock and opens the first one.

| Your try | It comes back, if you solve it each time |
|---|---|
| wrong | the next day, the day after, then in about 1 week, 6 weeks and 6 months |
| right, but slower than the exam allows | in about 5 days, 4 weeks and 3 months |
| right within the exam's time, 1 min 48 s for each mark | in about 2 months, then 8 |

They get up to a fifth of the time you usually study in a day, the wrong ones first. What doesn't fit moves on to the next day. So after a day off, or a month, you find
one day's worth and not a pile. The preparation score still counts only your first try at a question.

### Mixed test

The section at the left of Practice has **PYQs** and **Mixed test**; its button slides it open and shut. For a test, tick the subjects, and set how many questions (up to 100)
and how much time. Each subject gets about the share it has in the exam, with new questions first. The written ones stay out, as they have no answer to check.

Go back and forth and change your answers as you like: nothing says what is right, or where a question is from, before the end. Each answer is saved at once. The time runs on when
you do something else or close Cosmo, as in the exam, and when it is up the test is over. Then you see how many were right, and can go through all of them. Its time counts
as study, each question's for its own topic. What you got wrong comes back like any other question, and what you left out counts as not tried. Every test is kept, unless you give it up
with **Cancel test**: then nothing of it counts.

Only one thing is timed at once. If you start a test while a lecture, a book or notes are on the clock, that block is stopped and saved. After the test you start it again, and
a playlist goes on at the same second.

### Where they are from

**Get the questions** on the Practice page brings them in, once. They are [GATE Overflow](https://gateoverflow.in)'s, so Cosmo doesn't come with them: it downloads
the three topic-wise books they give away (46 MB, the edition for GATE CSE 2027), cuts the questions out on your computer, and deletes the books. That takes
a minute or a few. If you have the books already, choose the files instead. The questions are cut out as printed, so formulas and figures are exactly
theirs, and “How it is solved” opens the solution there. Difficulty is what the books say. They rarely say it of papers since 2018, so those go by
their marks (1: easy, 2: medium), and the 412 with neither count as medium. Only 38 are called hard. The 21 questions the books mark as having no right
option are left out.

## Reviews

They work as in Anki, with the notes of a topic for a card. The two numbers at the top of Today say where you are; click them to see which topics.

- **New** (blue): topics you had the first lecture or reading on today.
- **To review** (green): the notes to go through today. New notes come up the next day, and so does anything you forgot. After that a topic is due
  again on the day worked out from your rating.

A lecture alone brings nothing back. It does once you say you made notes.
To review, close the book, write or say all you remember, check it, and rate that.

[FSRS](https://github.com/open-spaced-repetition/free-spaced-repetition-scheduler), the model Anki uses, turns each rating into the
day you would be about to forget. Your first ratings set how fast you forget compared with the average. From 64 on, its optimizer
fits the whole curve to you.

There is no fixed number of reviews. They get up to half of the time you usually study (the last two weeks), and always up to half of your daily
target, at the minutes your reviews usually take. The most forgotten come first, and new notes never crowd out all of them. What doesn't fit moves on to the next days by itself,
so nothing is ever overdue. In the last 45 days before the exam, spare time goes to what would be weakest on the day.

**The exam date** (6 February 2028) is a placeholder: GATE 2028 has not been announced. Change it in Settings once it is.

## Stats

**The preparation score** is what an average GATE paper would give you today, out of 100. It goes through every question of the 23 papers since
2014 and adds up

> marks × studied × remembered × solve × in time

| Part | What it is | From |
|---|---|---|
| marks | 1 or 2, each paper brought to 100 | the papers |
| studied | your hours on the topic ÷ the hours a topic usually takes you, at most 1; or 5 PYQs solved on it | lectures, books |
| remembered | what FSRS says today; until the first review, fading as something hard | notes |
| solve | 1 ÷ (1 + e^(difficulty − skill)), from your first try at each question | PYQs |
| in time | 1 if you get to it in three hours at your speed, the surest first | the time your PYQs took |

Skill = your level + subject + topic + practice × ln(1 + PYQs solved on the topic). Cosmo finds the values that explain best what you got right
and wrong (item response theory, the maths behind adaptive tests), allowing for lucky guesses. Wrong MCQs need no extra term: a blind guess
earns ¼ of the marks and loses ¾ of a third of them, which is nothing.

**It is counted low on purpose, so that it never flatters you:**

- Skill is the lowest your results still allow, not the likeliest, and lower again for the exam hall.
- One in four of your PYQs counts as one you may have seen solved before.
- A topic you never solved a PYQ on counts as weaker. Written questions, which you mark yourself, and second tries don't count at all.
- In the hall a question takes you a good third longer, and a quarter of an hour goes to reading and checking.

Tested on 40,040 simulated students whose real score is known, many of whom do worse in the hall, had seen a quarter of the questions or practised only
what they are good at, it was above the real score for none. The price: a real 45 shows as about 27. All of this is `CAUTION` in
[score.mjs](server/score.mjs). Those students are made up, though, and only an exam can tell how it does for you.

Its six pieces make the whole paper: *right*; *out of time*, which you could solve but would not get to; *forgotten*; *wrong*, going by your results;
*not tested*, on topics you know with fewer than 5 PYQs solved; and *not studied*. The rank is that of GATE 2024 CS: 123,967 people, 14.92 marks on average
([the organisers' report](https://gate2024.iisc.ac.in/wp-content/uploads/2026/04/GATE2024StatisticalAndPerformanceReportWebVersion.pdf), pages 5 and 11).

**Everything else on the page is counted from your record, and what it means is for you to say.** Only two things are worked out: what you remember today
(by FSRS), and when a playlist or book will be done. The graphs are the same for everyone, in the same order and with the same groups, however much or
little there is to show. The two filters, a subject and a period, apply to all of it. Every percentage has the number behind it and
its **range**: the real value lies in it 19 times out of 20 (Wilson's interval). 50% of 20 PYQs can really be anything from 30 to 70%.

- **Subjects**: score, share of the paper's marks beside the share of your hours, topics begun, how much you remember today, PYQs right.
- **PYQs**, at the first try: right over time; how many minutes they took; right by difficulty, type and marks.
- **Notes**: how often you still remembered when a review came up, over time, by timing and by how settled the topic was; how likely you remember
  each topic today (FSRS); and *maturity*, the marks of the paper by how settled their topics are. *Late* is a quarter of the wait, and at least two days,
  past its date. *Mature* topics come back after three weeks or more; *exam-ready* ones have 5 PYQs solved and an even chance on a normal question as well.
- **Hours**: lectures, books, notes, PYQs.
- **Playlists and books**: what is left, how much an hour and a week, and when it will be done: the likeliest day, and between which it falls 8 times in 10,
  going by your last 8 weeks.

## The rest

**The clock** loses nothing when you close Cosmo. If that, or the computer's sleep, was for over three minutes, it asks whether you were
studying. With a video it needn't ask: it stops with the video. A small clock can stay on top of your other windows.

**Forest.** One tree for each day you study at least 15 minutes. Trees grow as you keep studying and as what you learned
that day settles; animals come with your streak. The last 60 trees stand in the forest: a new one joins the front row, the
rows behind move back, and the oldest leave. They all still count. The gear on the forest has every setting: scenery, weather, what plants a tree,
what missed days do, the heatmap's colours and style, and the layout.

## Your data

It is in plain files on your computer. There is no account, and nobody else gets to see it.

| What | Where |
|---|---|
| Everything you enter, about 0.4 MB a year | `AppData\Roaming\Cosmo\cosmo.db` |
| The questions, 78 MB | `AppData\Roaming\Cosmo\questions.db` |
| A copy of your data for each day, the last 14 | `Documents\Cosmo backups` |

Settings → **Your data** opens these places and lets you choose another folder for the copies, such as OneDrive or a USB stick. If that folder can't be written to one day,
the copies go to `AppData\Roaming\Cosmo\backups` until it can. A copy that holds more than there is now is never removed for a newer one.

If your data file is ever missing or empty, Cosmo doesn't begin anew by itself: it asks whether to go on from the newest copy.

**Import** takes one of the daily copies or a file from **Export everything**, also from an older Cosmo. Everything in Cosmo gives way to it, so you can go back to any of those days, or move to
another computer. What was there before is kept beside the daily copies, as `before-import-…`; the last five of these stay. The `.db` files are ordinary [SQLite](https://sqlite.org) databases that other programs
can open, and an exported file is JSON.

On a phone, the first two are in the app itself, where only Cosmo can reach them, and the copies are in `Documents/Cosmo backups`.

If something goes wrong, `cosmo.log` in the first folder says what. On a phone, Cosmo offers to copy the details if it can't go on.

Before a new version changes the data file, Cosmo puts a copy of it in `AppData\Roaming\Cosmo\backups`, as `before-update-…`. The change goes through completely, or the file stays as it was.
Afterwards everything that was in it before is compared, value by value. If Cosmo can't open at all, it looks for a newer version and offers to install it.

Cosmo goes online only to read a playlist you add and to play its videos (YouTube), to get the questions (GitHub, where GATE Overflow keeps its books), to look for a newer version of
itself a few times a day (GitHub), to be counted (this project's website, see below), and for live weather
if you switch that on (MET Norway, with OpenStreetMap to find your city). The player is YouTube's own, so YouTube sees what you watch, as on its own site. It is loaded
when you start a playlist, not before.

**Being counted:** while it is open, an installed Cosmo tells the website every ten minutes whether it is on Windows or Android, its version, and when it last said so. After a crash it also says what kind
of error it was and where in Cosmo's code. It has no number that stands for you, and says nothing of what you enter. The website keeps totals only. Settings → Counting switches it off.

**If a playlist can't be read:** Cosmo reads playlists the way YouTube's own page does, which YouTube can change at any time.
Then type the playlist's length by hand, or enter a free YouTube Data API key in Settings → Advanced.

## A new version

1. Try every change on this computer first. `npm run demo` opens Cosmo in the browser with made-up data.
2. When it is as it should be: `npm test`, then `npm run app:try` and `npm run apk:try` for the apps themselves.
3. Give it a number with `npm version 1.1.0 --no-git-tag-version`. In `CHANGELOG.md`, **Unreleased** becomes that number with the date, and an empty Unreleased begins above it.
   Put the number on the website too (`site/index.html`), and run `node tools/sample.mjs`: it leaves a data file of this version for all later ones to be tested with.
   Tests check that nothing of this was forgotten.
4. Commit, and push the tag, `v1.1.0`. GitHub installs it over the versions that were released, lets Cosmo update itself, tries the Android app on a simulated phone, and only then puts
   both up for download, with that part of the changelog as its text. If one of them fails, neither goes out. From then on it reaches everyone who has Cosmo, by itself.
5. Once it is there, push `main`. The website follows.

The Android app is signed with a key that `tools/android-key.ps1` makes once. **Keep a copy of it somewhere safe:** Android updates a Cosmo only with one that has the same key.
A newer Node for Android: `node tools/android-runtime.mjs --newest`. Then put the packages from `android/runtime` into the release `android-runtime`, as Termux deletes them after a while.

## The website's numbers

https://cosmo-gate.vercel.app/admin shows downloads, active users, how many are online, and crashes. On Vercel the project needs two things, once, for Production only:

1. **Storage** → Upstash for Redis, from the Marketplace, connected to the project. It brings its own variables, `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. **Settings** → **Environment Variables** → `ADMIN_PASSWORD`, with at least 12 characters. A new one signs everybody out.

Then deploy again. `GITHUB_TOKEN` is optional: a token without any rights, should GitHub ever refuse to say the number of downloads.

## Where things are

    desktop/main.mjs      the app's window; program.mjs runs the program below beside it
    android/              the same for Android: the window, the clock's notification and alarm, and updates in src/, and program.mjs, which runs the program below beside it
    desktop/installer.nsh what the installer asks: the terms, and the shortcuts
    server/program.mjs    the program as an app runs it, and how the two talk
    server/main.mjs       starts the program: the data file, its copies, and the screens
    server/today.mjs      what Today shows: your list, and what is scheduled
    server/calendar.mjs   which day each review falls on
    server/practice.mjs   the question bank, what became of each question, and when it comes back
    server/mixed.mjs      mixed tests: which questions, the time, and what came of them
    server/books.mjs      gets GATE Overflow's books; pyq/ cuts the questions out of them, and its topics.mjs says which topic each section belongs to
    server/copies.mjs     the daily copies, and the way back to one
    server/pulse.mjs      tells the website that this Cosmo is open, so that it can be counted
    server/version.mjs    what there is to say about versions; desktop/update.mjs fetches and installs them
    server/score.mjs      the preparation score
    server/stats.mjs      everything measured on the Stats page
    server/habits.mjs     regularity, consistency and focus rate, which no page shows at the moment
    server/memory.mjs     FSRS, fitted to your ratings
    server/terms.mjs      other words for each topic, for the search bars: add your own here
    server/syllabus.mjs   the GATE syllabus a new Cosmo starts with
    server/store.mjs      the data file; db.mjs has its tables
    server/timer.mjs      the clock: blocks, breaks, pauses, and following a video
    server/               also planning, playlists, the demo and the API
    server/forest/        what the forest shows, worked out from your study
    web/app/              the screens: today.js with schedule.js and add.js, focus.js, session.js, practice.js with mixed.js, syllabus.js, stats.js, settings.js; signs.js has the subjects' icons
    web/app/wrap.js       wraps the lines of a question anew for a narrow window
    web/app/player.js     the video below the timer; watching.js tells from its progress bar what was really watched
    web/forest/           Memory Forest's renderer, unchanged
    tools/icon.mjs        draws the app's icon; try-installer.ps1 installs, updates and removes Cosmo on GitHub's computers; sample.mjs makes the data files in test/data
    tools/apk.mjs         packs the Android app; android-runtime.mjs prepares Node for it, try-apk.mjs tries it on a simulated phone, android-key.ps1 makes its key, bell.mjs its bell
    site/                 the page with the download, https://cosmo-gate.vercel.app, and the terms and conditions; vercel.json says how Vercel serves it
    api/                  what the website works out: pulse.mjs counts the Cosmos that are open, get.mjs the downloads, and admin.mjs gives the numbers to site/admin. npm run site shows it all with made-up numbers
    docs/                 the pictures in the README
    AGENTS.md             the rules for changing Cosmo, for people and their AI agents
    CHANGELOG.md          what is new in each version; tools/changes.mjs gives a release its part of it
    .github/workflows/    release.yml: pull requests and pushes that change the app are tested on GitHub's computers, installer and simulated phone included; a tag such as v1.0.0 also puts both up for download
    test/                 the tests

## Credits

The forest and its heatmap are [Memory Forest](https://github.com/baraklevy20/memory-forest) 1.10.0 by Barak Levy,
under the [MIT licence](web/forest/LICENSE). `web/forest` and `web/forest-art` are its own files; `server/forest` is a port of its Python side,
changed to count study time instead of cards. `web/app/forest.js` changes two things about the drawing: where trees stand
once there are more than 60, and the old round trees of the Frozen river market, which keep one crown. The add-on can be supported [on Patreon](https://www.patreon.com/BarakLevy).

Questions: [GATE Overflow](https://gateoverflow.in), its contributors' topic-wise books.
Node on Android is the build of [Termux](https://termux.dev), with OpenSSL, ICU, SQLite, c-ares, zlib and LLVM's libc++, each under its own free licence.
Scheduling: [ts-fsrs and the FSRS optimizer](https://github.com/open-spaced-repetition) (MIT).
Interface: [Preact](https://preactjs.com) (MIT), [htm](https://github.com/developit/htm) (Apache 2.0).
Type: Atkinson Hyperlegible Next and Mono, by the Braille Institute (SIL Open Font License).
The app: [Electron](https://www.electronjs.org) (MIT). Reading the books: [MuPDF](https://mupdf.com) (AGPL).

## Licence

Copyright (C) 2026 dan-gsh. Cosmo is free software under the [GNU Affero General Public License](LICENSE), version 3 or later: you may use, share and change it, and
whoever passes it on, changed or not, passes on the source as well. MuPDF, which Cosmo contains, asks for the same.
