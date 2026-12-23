# RECALL · GRE Vocabulary

A short daily quiz for the words you recognise only after seeing the answer.

**[Try the interactive demo](https://recall-gre.mirroredgecko256.chatgpt.site)** · [Functionality guide](FUNCTIONALITY.md) · [Sample vocabulary](demo/sample.js)

While preparing for the GRE, I kept getting credit for words I couldn’t define. I would stare at a word, draw a blank, then recognise the right answer among four options. My score went up and the word disappeared from my mistakes list. That was the word I most wanted to see again.

I built RECALL to let a learner say **“I got this right, but I still need to practise it.”**

![RECALL daily practice dashboard with session settings, quick review lists and sample progress](docs/dashboard.jpg)

## Try it in a minute

1. Open **Mistakes** under Quick review. The demo starts with two sample mistakes.
2. Before you reveal the choices, mark the first word **Don’t recall**. Then select the right answer. *Lucid* means clear enough to follow easily. *Fleeting* means lasting only a short time.
3. Deliberately miss the next one. Open **See results**. The correct answer you flagged is in Don’t recall, while **Retry missed words** offers just the incorrect one.

No sign-in is required. The demo uses 90 original sample entries and simulated practice history. Refresh or select **Reset demo** to start over.

## From spreadsheet to study routine

**Who I built it for.** GRE candidates working through long, overlapping word lists who need a manageable daily session and a way to choose what to revisit.

**My role.** I identified the problem in my own study routine, defined the practice rules, tried successive versions and prioritised changes based on what broke or felt misleading. I used AI to help implement the interface, quiz logic and regression tests. The public version uses the same practice engine with a sample curriculum and a separate demo experience.

| What I noticed | What I changed | Trade-off |
| --- | --- | --- |
| An Excel list left me deciding where to start each day. | Added 10-, 20- and 30-word sets, with due reviews and room for new material. | Short sets make a backlog easier to start, but they may leave reviews for later. |
| Seeing choices too early gave me a cue. | Added **Recall first** and questions in both directions. | One extra tap per question. Learners can turn it off. |
| A correct guess and confident knowledge earned the same score. | Separated manual confidence labels from automatically graded mistakes. | Learners must judge their own recall. |
| I wanted to revisit familiar words without losing my difficult list. | Added a separate **Confident** basket. Switching labels moves the word. | The labels are deliberately simple. They cannot express every degree of uncertainty. |
| A second source repeated words in slightly different forms. | Kept complete decks for group practice and added a **New families** view. | Related forms need editorial review. Similar spelling alone is unreliable. |
| A group picker failed to appear in an iPad file preview. | Replaced nested dropdowns with numbered buttons and made the demo accessible by URL. | A tablet-sized browser test covers layout. Physical iPad file previews can behave differently. |

## The product decision that mattered most

A quiz answer records what happened on one attempt. A confidence label records what the learner wants to practise next. Only the learner can change that label. In the example below, *lucid* earned a point and stayed in **Don’t recall**.

<p align="center"><img src="docs/answer.jpg" width="640" alt="Lucid marked Don’t recall while the learner receives credit for the correct definition"></p>

A missed answer is due immediately. Correct answers on separate days move the next review out by 1, 3, 7, 14 and then 30 days. Repeating an easy word several times in one sitting cannot accelerate that schedule. The [workflow guide](FUNCTIONALITY.md) covers small review lists, group ranges, keyboard controls, scoring, retries and backups.

## What I would test next

The iterations above came from personal use. I haven’t established an improvement in retention or exam scores.

- **Recall first.** Compare matched word sets with choices hidden or visible. After seven days, ask for each meaning without options and score it against an agreed rubric. Track completion time and unfinished sessions alongside recall.
- **Correct guesses.** Compare delayed recall for correct answers marked Don’t recall and those marked Confident. If the labels predict a useful difference, test whether prioritising flagged guesses changes the next review.
- **Usability.** Observe first-time learners trying to revisit a correctly guessed word without instructions. Check whether they look under Mistakes or Don’t recall before adding more features.

The next build would focus on a short, optional free-response check and clearer review timing. I would revisit account sync only after understanding how often learners need to move between devices.

## Implementation and privacy

The app uses HTML, responsive CSS and vanilla JavaScript. [The quiz engine](app/game.js) handles session selection, spacing, answer choices, confidence labels and local backup validation. [Sample data](demo/sample.js) is separate from that logic. The illustration is a local SVG. No build step, API key or AI service is required to play.

The hosted demo keeps changes in tab memory and disables progress imports and exports. A downloaded copy opened directly as a local file starts with empty progress and can use browser storage and JSON backups. The repository excludes the original study spreadsheets, proprietary vocabulary collections, personal records and hosting credentials.

### Run and verify

Download the repository ZIP, extract it and open [index.html](index.html) in a desktop browser for the local version. To reproduce the hosted demo, serve the extracted directory over HTTP, for example with `python3 -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000`.

With Node.js 20 or later, run `npm test` from the root. No package installation is required. The [quiz tests](tests/quiz.js) exercise question generation, scheduling and basket consistency. The [workflow tests](tests/workflows.js) cover group controls, imports, retries, storage isolation and reset using a simulated browser. [See an example results screen](docs/results.jpg).

[Explore ENDGAME, my study time tracker](https://github.com/Kaigu26/ENDGAME)
