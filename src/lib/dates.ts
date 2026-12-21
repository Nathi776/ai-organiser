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
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY_THEN_MONTH = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MONTH}\\b`);
const MONTH_THEN_DAY = new RegExp(`\\b${MONTH}\\s+(\\d{1,2})\\b`);

/** Turns a phrase like "next Friday" into zero or more candidate dates. */
export function dueCandidates(dueText: string | null, noteDate: string): Candidate[] {
  if (!dueText) return [];
  const t = dueText.toLowerCase();
  const base = parse(noteDate);
  const found: Date[] = [];

  let m: RegExpMatchArray | null;
  if ((m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) {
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
    const wd = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[1].slice(0, 3));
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

  const extra = /\bbefore\b/.test(t) ? '"before" can mean the day earlier' : undefined;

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