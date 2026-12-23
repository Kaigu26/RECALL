# RECALL functionality guide

[Open the demo](https://recall-gre.mirroredgecko256.chatgpt.site) · [Product story](README.md) · [Quiz logic](app/game.js)

## A two-question walkthrough

1. Start from a fresh demo and select **Mistakes** in Quick review. The sample has two missed words. Recall first is on.
2. Try to remember the answer before pressing **Show choices**. If you need a hint, mark **Don’t recall**. Pick the right answer. For this sample, *lucid* means clear enough to follow easily, and *fleeting* means lasting only a short time. The order varies.
3. Select **Next question**. Pick an incorrect option on purpose and select **See results**. You should see one correct answer and one word to revisit. Don’t recall now contains four words, including the correct answer you flagged.
4. Select **Retry missed words** to get just the second question. Answer correctly and return home. **Mistakes** now shows zero. **Don’t recall** still has four entries.
5. Use **Reset demo** to return to the starting example at any time.

## Dashboard

| Indicator | How it works |
| --- | --- |
| Words practised | Unique words with at least one graded attempt, divided by the total number of sample words. The bar shows this fraction. |
| Due for review | Previously answered words whose review date is today or earlier, including unresolved mistakes. This counts the full library even when a smaller list is selected. |
| 3+ correct days | Words with a run of correct answers on three or more distinct practice dates since the last error. Dates need not be consecutive. |
| Day streak | Consecutive local calendar days with a graded answer. Yesterday’s streak stays visible until the end of today, so the learner has time to practise. |

The public demo starts with fictional study activity. The **Reset demo** control restores that example. **View code** opens the GitHub project in a new tab.

## Build a session

Open **Word list** and choose a source. Selecting a deck resets group selection to mixed. Press Escape to close the menu without changing your choice.

| Source | Selection rule |
| --- | --- |
| All words | The 90 unique sample entries, counted once each. |
| Core deck | 60 entries in two groups of 30, in the order of the sample file. |
| Expansion deck | Two groups of 30. Thirty entries also appear in Core. |
| New families | 28 expansion entries after excluding exact overlaps and two related forms, *lucidity* and *resilience*. Family relationships are explicitly curated. |
| Tier A and Tier B | First and second halves of Core. These illustrate prioritisation without claiming real exam-frequency rankings. |
| Don’t recall and Confident | Lists controlled by the learner. |
| Mistakes | All words whose most recent graded answer was incorrect. |

Within **Core deck** or **Expansion deck**, use **Mixed groups** for the entire deck, **Single group** to tap one number, or **Group range** to choose the first and last numbers, inclusive. After a first tap, earlier end numbers are disabled. Use **From group** or **To group** to revise either endpoint. The count updates with the selection.

Choose **10**, **20** or **30** words. If a list is smaller, the session uses all available words once. An empty list displays a message and disables Start practice. Choose another list to continue.

| Question type | Prompt | Answer choices |
| --- | --- | --- |
| Mixed | Both directions, balanced to within one question | The app favours reversing the previous direction for a reviewed word when possible. |
| Find the meaning | Word | Four definitions |
| Find the word | Definition | Four words |

**Recall first** hides answer choices until **Show choices** is pressed. The learner can think or say the answer aloud. RECALL scores only the selected option. It does not listen, analyse typed responses or measure unaided recall automatically. Turn the switch off for immediate multiple choice.

## During practice

- **Start practice** creates the question set. Each prompt has exactly one designated answer. Candidate alternatives are drawn from the selection first. The broader deck supplies alternatives for a small basket. Seeing an option never changes that word’s history.
- Mark **Don’t recall** when you needed a cue or **Confident** when you knew the answer. You can do this before revealing the options, after revealing them or after grading. Selecting the other label moves the word. Selecting the active label removes it.
- An answer locks the choices. The correct choice is highlighted. A wrong selection is marked separately. The feedback includes a definition, example, synonym and antonym. A dictionary link is available only for records with an optional reference URL. The original sample entries are self-contained.
- **Next question** advances after grading. The progress bar counts graded questions. The in-set streak counts consecutive correct answers and resets on an error.
- **Exit set** asks for confirmation. Cancelling keeps the question open. Leaving retains completed answers and labels for the life of the current session or local save. The unfinished set cannot be resumed.

### What changes when you answer?

| Action | Score | Mistakes | Confidence basket |
| --- | --- | --- | --- |
| Mark a word Don’t recall | Unchanged | Unchanged | Moves it to Don’t recall |
| Answer it correctly after a hint | Correct | Removes it | Stays in Don’t recall |
| Answer a Confident word incorrectly | Incorrect | Adds it | Stays in Confident |
| Remove a confidence label | Unchanged | Unchanged | Neither basket |

## Review and scheduling

**Quick review** starts a quiz directly from a basket or Mistakes, using the current size, question type and recall setting. These lists are shuffled. Removing a word does not rewrite the current set. The next set uses the updated list.

Regular practice prioritises due mistakes, then other due words. When enough new words are available, the app reserves 30% of a standard set for them. Remaining places go to unseen words, overflow reviews and finally words due later. Tiers and individual groups take unseen words in source order before shuffling the session.

The first correct day schedules a review in **1 day**. Further correct days move the interval to **3, 7, 14 and 30 days**, capped at 30. Correct repeats on the same day count as attempts without lengthening the interval. An error resets the run and makes the word due today. A correct retry restarts the interval at one day. These are product rules, with no claim of an optimal learning schedule.

## Results and repeat practice

**See results** shows accuracy rounded to a whole percent, correct and incorrect totals, best in-set streak, basket sizes and the missed words with definitions. **Retry missed words** appears only after an error and uses just the last round’s misses. **New set** uses the current source and settings again. If the list is now empty, the app returns home. **Back to home** opens setup.

![Sample results showing a single missed word and the retry option](docs/results.jpg)

## Keyboard and touch

Use **1–4** for visible choices and **Enter** to reveal choices or advance after grading. Tab to a control and press Space to activate it. Numbered group buttons support touch. Correctness is shown with symbols as well as colour.

## Progress and privacy

The hosted demo uses in-memory state. Refreshing, closing the tab or resetting discards changes. There is no sign-in or connected study database. The public demo disables backup import and export.

To use persistent practice with the same sample vocabulary, download and extract the project and open **index.html** directly in a compatible desktop browser. The file version starts empty. It uses a separate browser storage key, and its session settings, answers and labels persist when storage is available. File storage behaviour varies by browser and path. There is no automatic device sync.

- **Export progress** saves a dated JSON file containing review history, daily counts, baskets and preferences. Keep this file private.
- **Import progress** accepts a compatible JSON backup and asks before replacing the current state. The app ignores unknown words, removes duplicate entries and clears ambiguous labels when a word appears in both baskets. It reports conflicts. Malformed files leave the current progress intact.
- With storage blocked, practice continues in memory and the app displays a warning. Export before leaving. For an unreadable save, import a good backup or use **Save current progress instead** after confirmation. The app attempts to preserve the unreadable copy separately.
- An older tab checks for updated progress before writing. Simultaneous writes can still conflict. Use one active practice tab.
