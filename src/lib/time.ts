/**
 * All scheduling is reasoned about in the *business's* wall clock, then stored
 * as absolute instants. These helpers convert between the two without pulling
 * in a date library.
 */

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function partsInZone(tz: string, date: Date) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  });
  const out: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) out[p.type] = p.value;
  return out;
}

function zoneOffsetMs(tz: string, date: Date) {
  const p = partsInZone(tz, date);
  const asUtc = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour) === 24 ? 0 : Number(p.hour),
    Number(p.minute),
    Number(p.second)
  );
  return asUtc - date.getTime();
}

/** Turn a wall-clock time in `tz` into the real instant it refers to. */
export function zonedToInstant(
  tz: string,
  y: number,
  m: number,
  d: number,
  hh: number,
  mm: number
): Date {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let offset = zoneOffsetMs(tz, new Date(guess));
  let ts = guess - offset;
  offset = zoneOffsetMs(tz, new Date(ts)); // second pass handles DST edges
  return new Date(guess - offset);
}

/** Wall-clock fields of an instant, as seen in `tz`. */
export function instantToZoned(tz: string, date: Date) {
  const p = partsInZone(tz, date);
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour) === 24 ? 0 : Number(p.hour),
    minute: Number(p.minute),
    weekday: DAY_NAMES.indexOf(p.weekday),
  };
}

export type DayKey = { year: number; month: number; day: number };

export function todayIn(tz: string): DayKey {
  const z = instantToZoned(tz, new Date());
  return { year: z.year, month: z.month, day: z.day };
}

export function addDays(day: DayKey, n: number): DayKey {
  const d = new Date(Date.UTC(day.year, day.month - 1, day.day));
  d.setUTCDate(d.getUTCDate() + n);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function dayOfWeek(day: DayKey): number {
  return new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
}

export const pad = (n: number) => String(n).padStart(2, "0");

export function dayId(day: DayKey) {
  return `${day.year}${pad(day.month)}${pad(day.day)}`;
}

/** Stable id for one bookable slot — the basis of the lock that stops double-booking. */
export function slotKey(day: DayKey, minutesFromMidnight: number) {
  const hh = Math.floor(minutesFromMidnight / 60);
  const mm = minutesFromMidnight % 60;
  return `${dayId(day)}-${pad(hh)}${pad(mm)}`;
}

export function hhmmToMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToHhmm(mins: number) {
  return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
}

/** "2:30 PM" — how Filipinos actually read a time. */
export function prettyTime(mins: number) {
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

export function prettyDate(day: DayKey, opts: { withYear?: boolean } = {}) {
  const d = new Date(Date.UTC(day.year, day.month - 1, day.day));
  return d.toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(opts.withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

export function peso(amount: number) {
  return `₱${amount.toLocaleString("en-PH")}`;
}
