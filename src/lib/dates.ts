export type Candidate = { date: string; label: string; hint?: string };

const D3 = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const M3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Fixed-date SA public holidays only (Good Friday / Easter Monday move each year)
const HOLIDAYS: Record<string, string> = {
  "01-01": "New Year's Day", "03-21": "Human Rights Day", "04-27": "Freedom Day",
  "05-01": "Workers' Day", "06-16": "Youth Day", "08-09": "National Women's Day",
  "09-24": "Heritage Day", "12-16": "Day of Reconciliation",
  "12-25": "Christmas Day", "12-26": "Day of Goodwill",
};

const pad = (n: number) => String(n).padStart(2, "0");
// All maths in UTC so time zones and daylight saving can't shift a date
const parse = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/** Returns true only for real calendar dates in YYYY-MM-DD format. */
export function isValidIsoDate(value: string): boolean {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === mo - 1 &&
    date.getUTCDate() === d
  );
}
const fmt = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

// First occurrence of a weekday on or after `from` (returns `from` itself if it already is that weekday)
const nextWeekday = (from: Date, wd: number) =>
  addDays(from, (wd - from.getUTCDay() + 7) % 7);

function nextMonthDay(base: Date, month: number, day: number) {
  for (let y = base.getUTCFullYear(); y <= base.getUTCFullYear() + 1; y++) {
    const d = new Date(Date.UTC(y, month, day));
    if (d.getUTCMonth() === month && d >= base) return d; // month check rejects 31 Feb etc.
  }
  return null;
}

function nextDayOfMonth(base: Date, day: number) {
  for (let i = 0; i < 13; i++) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + i, day));
    if (d.getUTCDate() === day && d >= base) return d; // skips months without that day
  }
  return null;
}

const WEEKDAY = /\b(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/;
const AMOUNT = "(\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten)";
const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY_THEN_MONTH = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MONTH}\\b`);
const MONTH_THEN_DAY = new RegExp(`\\b${MONTH}\\s+(\\d{1,2})\\b`);
const RELATIVE_WEEKDAY = new RegExp(`\\bin\\s+${AMOUNT}\\s+(days?|weeks?)\\s+on\\s+${WEEKDAY.source}`);
const RELATIVE_OFFSET = new RegExp(`\\bin\\s+${AMOUNT}\\s+(days?|weeks?)\\b`);
const RELATIVE_WITHIN = new RegExp(`\\bwithin\\s+${AMOUNT}\\s+(days?|weeks?)\\b`);
const UNSUPPORTED_RELATIVE = /\b(?:in|within)\b.*\b(?:days?|weeks?|months?|years?)\b/;

function relativeOffset(amount: string, unit: string): number | null {
  const count = NUMBER_WORDS[amount] ?? (/^\d+$/.test(amount) ? Number(amount) : null);
  const isWeeks = unit.startsWith("week");
  if (count === null || count < 1 || count > (isWeeks ? 52 : 365)) return null;
  return count * (isWeeks ? 7 : 1);
}

function weekdayIndex(weekday: string) {
  return ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(weekday.slice(0, 3));
}

function nextWeekMonday(base: Date) {
  const offset = (1 - base.getUTCDay() + 7) % 7 || 7;
  return addDays(base, offset);
}

/** Turns a phrase like "next Friday" into zero or more candidate dates. */
export function dueCandidates(dueText: string | null, noteDate: string): Candidate[] {
  if (!dueText) return [];
  const t = dueText.toLowerCase();
  const base = parse(noteDate);
  const found: Date[] = [];

  let m: RegExpMatchArray | null;
  if ((m = t.match(RELATIVE_WEEKDAY))) {
    const offset = relativeOffset(m[1], m[2]);
    if (offset !== null) {
      // An explicit weekday means the first matching day on or after the relative offset.
      found.push(nextWeekday(addDays(base, offset), weekdayIndex(m[3])));
    }
  } else if ((m = t.match(RELATIVE_OFFSET))) {
    const offset = relativeOffset(m[1], m[2]);
    if (offset !== null) found.push(addDays(base, offset));
  } else if ((m = t.match(RELATIVE_WITHIN))) {
    const offset = relativeOffset(m[1], m[2]);
    if (offset !== null) found.push(addDays(base, offset));
  } else if (UNSUPPORTED_RELATIVE.test(t)) {
    return [];
  } else if (/\bend of (the )?next week\b/.test(t)) {
    found.push(addDays(nextWeekMonday(base), 4));
  } else if ((m = t.match(WEEKDAY)) && /\bnext week\b/.test(t)) {
    const monday = nextWeekMonday(base);
    found.push(addDays(monday, (weekdayIndex(m[1]) + 6) % 7));
  } else if (/\bnext week\b/.test(t)) {
    const monday = nextWeekMonday(base);
    const sameWeekday = addDays(base, 7);
    const friday = addDays(monday, 4);
    // "Next week" is ambiguous: offer Monday, the same weekday, and Friday, deduplicated.
    found.push(...new Map([monday, sameWeekday, friday].map((date) => [fmt(date), date])).values());
    found.sort((a, b) => a.getTime() - b.getTime());
  } else if ((m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) {
    found.push(parse(m[0]));
  } else if (/\btoday\b/.test(t)) {
    found.push(base);
  } else if (/\btomorrow\b/.test(t)) {
    found.push(addDays(base, 1));
  } else if (/\bend of (the )?month\b/.test(t)) {
    found.push(new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)));
  } else if (/\b(end of (the )?week|eow)\b/.test(t)) {
    found.push(addDays(base, (5 - base.getUTCDay() + 7) % 7)); // this Friday, or today if Friday
  } else if ((m = t.match(DAY_THEN_MONTH))) {
    const d = nextMonthDay(base, M3.map((x) => x.toLowerCase()).indexOf(m[2].slice(0, 3)), Number(m[1]));
    if (d) found.push(d);
  } else if ((m = t.match(MONTH_THEN_DAY))) {
    const d = nextMonthDay(base, M3.map((x) => x.toLowerCase()).indexOf(m[1].slice(0, 3)), Number(m[2]));
    if (d) found.push(d);
  } else if ((m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)\b/))) {
    const d = nextDayOfMonth(base, Number(m[1]));
    if (d) found.push(d);
  } else if ((m = t.match(WEEKDAY))) {
    const wd = weekdayIndex(m[1]);
    const first = nextWeekday(base, wd);
    const isNext = /\bnext\b/.test(t);
    if (isNext && first.getTime() === base.getTime()) {
      // "next Thursday" written on a Thursday can't mean today
      found.push(addDays(first, 7));
    } else {
      found.push(first);
      if (isNext) found.push(addDays(first, 7)); // "next Friday" is ambiguous: offer both
    }
  }

  const extra = /\bbefore\b/.test(t)
    ? '"before" can mean the day earlier'
    : /\bwithin\b/.test(t)
      ? '"within" can mean any day earlier'
      : undefined;

  return found.map((d) => {
    const hints: string[] = [];
    const holiday = HOLIDAYS[`${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`];
    if (holiday) hints.push(`Public holiday: ${holiday}`);
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) hints.push("Weekend");
    if (extra) hints.push(extra);
    const yr = d.getUTCFullYear() !== base.getUTCFullYear() ? ` ${d.getUTCFullYear()}` : "";
    return {
      date: fmt(d),
      label: `${D3[d.getUTCDay()]} ${d.getUTCDate()} ${M3[d.getUTCMonth()]}${yr}`,
      hint: hints.join(" · ") || undefined,
    };
  });
}