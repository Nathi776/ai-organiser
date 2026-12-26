# AI Organiser

Paste messy notes (meeting notes, a voice-note transcript) and get a summary plus action items. Tasks are kept in one place, and the app asks you to fix anything it can't be sure about, such as a missing owner or an ambiguous date.

Built for The Innoverse Junior Developer mini project.

## How to run it

Needs Node.js 20.9 or newer and a free Gemini API key from https://aistudio.google.com/apikey.

```bash
git clone https://github.com/Nathi776/ai-organiser.git
cd ai-organiser
npm install
cp .env.example .env.local     # on Windows PowerShell: Copy-Item .env.example .env.local
# open .env.local and paste your key after GEMINI_API_KEY=
npm run dev
```

If you get a 404 about the model, set `GEMINI_MODEL` in `.env.local` to a current Gemini Flash model.

Open http://localhost:3000. The first load is slow because Next compiles on demand. The SQLite database (`organiser.db`) is created automatically on first run. There is no live link: SQLite needs a writable disk, which most free hosts don't give.

## What it does

- **Extract:** a short summary plus tasks, each with owner, who raised it, the exact deadline wording, priority, and the sentence it came from. Summaries are kept in a "Previous notes" list.
- **Keep organised:** every task from every note is saved in SQLite and grouped into "Needs your attention", "Ready" and "Done". Search by text and filter by owner.
- **Fix gaps:** assign or change the owner, confirm or change the date from candidates, edit the title, set priority and project, or delete a task.
- **"What should I do today?":** the top 3 open tasks, each with the reasons it was picked.
- **Your name (optional):** tells the AI who "I" is in voice-note transcripts.

## Decisions I made, and why

1. **The AI never produces dates.** It copies the phrase ("next Friday") and plain code (`src/lib/dates.ts`) turns it into candidates from the note's date. Models are unreliable at date arithmetic, and code is predictable and testable. Ambiguous phrases offer both options and flag public holidays: "next Friday" written on 17 Dec 2026 offers 18 Dec and 25 Dec, which is Christmas Day.
2. **No guessing owners.** Someone saying "the invoice needs sorting" doesn't make them its owner, so `mentioned_by` and `assigned_to` are separate fields. If the text doesn't say who does it, the owner is empty and the UI asks.
3. **Every task shows its source sentence, checked by code.** If the quoted sentence isn't actually in the notes, the task is flagged. This catches invented tasks.
4. **The code decides what's missing, not the AI.** `needs` is computed from empty fields.
5. **"Today" is a scoring rule, not AI.** Overdue > due today > due soon > priority, with the reasons shown. It is predictable and I can explain every pick.
6. **SQLite, run locally.** One file, no setup, and notes plus tasks are saved in one transaction.
7. **Empty results aren't saved**, so junk input doesn't leave empty records.
8. **Search and owner filters run in the browser.** The task list is small, so filtering needs no extra server request. Search covers title, project, owner, and source quote; it intentionally excludes who mentioned the task and the raw due-date wording. If the selected owner's last task is reassigned or deleted, the filter resets to "All". Today picks stay global rather than following the current filters, so the daily recommendation isn't accidentally narrowed by a search.

## How I used AI to build it

I used Claude for the first version and GitHub Copilot in VS Code for subsequent code changes, fixes and reviews. I built the project in stages: extraction, storage, dates, UI, then hardening. After that I extended it with automated tests for dates, the task API and the filter; task editing, priority and delete; the editable project field; owner filtering and search; and extra date phrases. I checked the work by running the app on my own notes, trying junk input, and reading failing tests and terminal errors before accepting an explanation. That caught real problems, for example a date test that expected the wrong weekday and a "medium" vs "normal" priority mismatch that would have broken the dropdown.

What I decided myself: that a person saying "the invoice needs sorting" isn't its owner, so `mentioned_by` and `assigned_to` are separate fields, and that "next Friday" should ask me to confirm a date and not guess one.

How I checked the AI's work:
- I ran the extraction on three note sets and checked the output against what I expected, which exposed problems (see below).
- I tried junk input (`hello`, gibberish, notes with no actions).
- When something failed, I read the terminal error before accepting any explanation. The gibberish "failure" turned out to be a temporary 503 from Gemini, not what the AI first assumed.

The app also uses Gemini (`gemini-3.5-flash-lite`, set in `.env.local`) at runtime for extraction only.

## One place the AI got it wrong

On my first run with `samples/03-voice-note.txt`, the AI made two mistakes: it treated “Not urgent” as a deadline, and it left out “remind me to call my mom.” I changed the prompt so vague urgency isn't mistaken for a due date and personal reminders are still captured as tasks. I also added instructions for handling self-corrections, cancelled items, and first-person references when the speaker's name is known. I reran the sample and checked the result; the corrected output is in `samples/`.

## Testing

Run `npm test` for the automated tests (Vitest): date parsing, the task API validation, and the owner/search filter.

Three sample notes are in `samples/`, each with the notes (`.txt`) and what the app returned (`.json`):

1. `01-thabo-invoice`: no owner, an ambiguous "next Friday", "someone should".
2. `02-sipho-nomsa-logo`: clear owners, a vague "at some point", chit-chat that shouldn't become a task.
3. `03-voice-note`: um/uh filler, a self-correction (Wednesday, no wait, Thursday), a cancelled task, a personal reminder.

I also tried `hello`, `asdf qwer zxcv`, and notes with no actions. Each gives "No action items found".

## What doesn't work yet

- Date parsing covers common phrases only: weekdays, "the 30th", "5 January", "tomorrow", "end of month", "in 3 days / 2 weeks", and "next week". Anything else falls back to the date picker. Months and years ("in 2 months") are not supported.
- A weekday on the same day means today. "Next Thursday" written on a Thursday means the following week.
- Only fixed-date South African public holidays are flagged. Good Friday and Easter Monday aren't.
- Extraction isn't fully deterministic. The AI's guess at `project` can differ between runs, so you can correct it in the app.
- The AI's `priority` is mostly "normal". You can set it by hand, and the Today ranking uses it.
- Search covers title, project, owner and the source sentence, not who raised the task or the deadline wording.
- The optional speaker name strips line breaks and is capped at 40 characters, but the words are still placed in the extraction prompt (a minor prompt-injection risk, low for a single-user local app).
- Input is text only: paste a transcript. Audio isn't transcribed.
- Single user, no login, local SQLite only.

## What I'd improve with more time

1. **Add a stronger date parser.** I would support months, years and more natural deadline wording, with tests for ambiguous or unsupported phrases so the app never silently guesses.
2. **Make priority and project editing more deliberate.** Priority is currently AI-estimated, so I would add manual controls and clear indicators showing whether a value came from the note or was confirmed by the user.
3. **Answer questions about previous notes.** I would let users search or ask for tasks across their saved notes, such as overdue work or everything connected to a client.
4. **Support multiple users and a hosted database.** SQLite is useful locally, but a hosted PostgreSQL database and accounts would make the app usable across devices.
5. **Improve the test and deployment setup.** I would add UI tests for editing and filtering, API integration tests for database changes, and automated lint, test and build checks on every push.
6. **Accept voice notes directly.** I would transcribe audio with Gemini and show the transcript for review before extracting tasks.