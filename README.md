# AI Organiser

Paste messy notes (meeting notes, a voice-note transcript) and get a summary plus action items. Tasks are kept in one place, and the app asks you to fix anything it can't be sure about, such as a missing owner or an ambiguous date.

Built for The Innoverse Junior Developer mini project.

## How to run it

Needs Node.js 20.9 or newer and a free Gemini API key from https://aistudio.google.com/apikey.

```bash
git clone <https://github.com/Nathi776/ai-organiser.git>
cd ai-organiser
npm install
cp .env.example .env.local     # on Windows PowerShell: Copy-Item .env.example .env.local
# open .env.local and paste your key after GEMINI_API_KEY=
npm run dev
```

Open http://localhost:3000. The first load is slow because Next compiles on demand. The SQLite database (`organiser.db`) is created automatically on first run. There is no live link: SQLite needs a writable disk, which most free hosts don't give.

## What it does

- **Extract:** summary plus tasks, each with owner, who raised it, the exact deadline wording, priority, and the sentence it came from.
- **Keep organised:** every task is saved in SQLite across all notes, grouped into "Needs your attention", "Ready" and "Done", with a checkbox to mark tasks done.
- **Fix gaps:** assign an owner, or confirm a date from candidates.
- **"What should I do today?":** the top 3 open tasks, each with the reasons it was picked.
- **Your name (optional):** tells the AI who "I" is in voice notes.

## Decisions I made, and why

1. **The AI never produces dates.** It copies the phrase ("next Friday") and plain code (`src/lib/dates.ts`) turns it into candidates from the note's date. Models are unreliable at date arithmetic, and code is predictable and testable. Ambiguous phrases offer both options and flag public holidays: "next Friday" written on 17 Dec 2026 offers 18 Dec and 25 Dec, which is Christmas Day.
2. **No guessing owners.** Someone saying "the invoice needs sorting" doesn't make them its owner, so `mentioned_by` and `assigned_to` are separate fields. If the text doesn't say who does it, the owner is empty and the UI asks.
3. **Every task shows its source sentence, checked by code.** If the quoted sentence isn't actually in the notes, the task is flagged. This catches invented tasks.
4. **The code decides what's missing, not the AI.** `needs` is computed from empty fields.
5. **"Today" is a scoring rule, not AI.** Overdue > due today > due soon > priority, with the reasons shown. It is predictable and I can explain every pick.
6. **SQLite, run locally.** One file, no setup, and notes plus tasks are saved in one transaction.
7. **Empty results aren't saved**, so junk input doesn't leave empty records.
8. **Search and owner filters run in the browser.** The task list is small, so filtering needs no extra server request. Search covers title, project, owner, and source quote; it intentionally excludes who mentioned the task and the raw due-date wording. If the selected owner's last task is reassigned or deleted, the filter resets to "All". Today picks stay global rather than following the current filters, so the daily recommendation isn't accidentally narrowed by a search.
9. **Browser-only defaults avoid hydration mismatches.** The server can't know the visitor's local date or saved speaker name, so `useSyncExternalStore` supplies an empty server snapshot and reads those values in the browser after hydration. This also avoids setting those defaults synchronously inside an effect.

## How I used AI to build it

## How I used AI to build it

I built this in a single long conversation with Claude, working in sessions: extraction, storage, dates, UI, then hardening. Claude wrote most of the code. My part was running it on my Windows machine, testing it, and bringing the real errors back to fix.

What I decided myself: that a person saying "the invoice needs sorting" isn't its owner, so `mentioned_by` and `assigned_to` are separate fields, and that "next Friday" should ask me to confirm a date and not guess one.

How I checked the AI's work:
- I ran the extraction on three note sets and checked the output against what I expected, which exposed problems (see below).
- I tried junk input (`hello`, gibberish, notes with no actions).
- When something failed, I read the terminal error before accepting any explanation. The gibberish "failure" turned out to be a temporary 503 from Gemini, not what the AI first assumed.

I read through the code afterwards until I could explain each part: [only keep this line once it's true].

The app also uses Gemini (`gemini-3.5-flash-lite`, set in `.env.local`) at runtime for extraction only.

## One place the AI got it wrong

[PICK ONE and tell it in your words. Options that really happened:]

- **Voice-note extraction.** The first run on `samples/03-voice-note.txt` wrongly put "Not urgent" in the deadline field and silently dropped "remind me to call my mom". I tightened the prompt (urgency words aren't deadlines, personal reminders are tasks, self-corrections use the last version, "I" refers to the speaker) and re-ran it. The fixed output is in `samples/`.
- **Misdiagnosing an error.** Gibberish input showed "Extraction failed". I first assumed the model's reply was malformed, but the terminal showed a temporary 503 "high demand" from Gemini. I added retries, a clear "AI is busy" message, and validation so an unreadable reply counts as "no tasks found".
- **A retired model name.** The model name the AI suggested had been retired for new accounts. The API error named the replacement, so I switched and made the model configurable through an environment variable.

## Testing

Three sample notes are in `samples/`, each with the notes (`.txt`) and what the app returned (`.json`):

1. `01-thabo-invoice`: no owner, an ambiguous "next Friday", "someone should".
2. `02-sipho-nomsa-logo`: clear owners, a vague "at some point", chit-chat that shouldn't become a task.
3. `03-voice-note`: um/uh filler, a self-correction (Wednesday, no wait, Thursday), a cancelled task, a personal reminder.

I also tried `hello`, `asdf qwer zxcv`, and notes with no actions. Each gives "No action items found". Automated tests cover date parsing, task filtering, and task API validation; run them with `npm test`.

## What doesn't work yet

- `dates.ts` supports weekdays, named dates, "today"/"tomorrow", "end of month", numeric offsets in days or weeks (number words one to ten), "within" offsets, "Friday next week", and "in 2 weeks on Friday". "Next week" offers Monday, the same weekday, and Friday as candidates. Other phrasing falls back to the date picker.
- A weekday phrase matching the note's date means today; an explicit "next [weekday]" means a later occurrence.
- Offsets in months or years, such as "in 2 months", are not supported. Only fixed-date South African public holidays are flagged; floating holidays such as Good Friday and Easter Monday aren't.
- Extraction isn't fully deterministic: the `project` field sometimes changes between runs on the same note.
- `priority` is the AI's guess and is mostly "normal", so it's a weak signal in Today.
- No editing of titles, no deleting, and no login. It is single-user.

## What I'd improve with more time

[YOUR WORDS: what you'd build next, in your order. Ideas: automated tests for `dates.ts`, setting priority by hand, answering questions about past notes, editing and deleting tasks, a live deployment with a hosted database.]