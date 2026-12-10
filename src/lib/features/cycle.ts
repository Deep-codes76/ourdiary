// Period tracking, shown on the calendar.
//
// Both partners see it, and either can log a period for either person, so a
// couple where both have cycles works the same as one where only one does.
// Entries are stored as one shared list (see the `cycle:` key in
// src/lib/local-store.ts). Predictions come from the person's own history:
// the average gap between period starts, and the average period length.
//
// Import-free so tests/cycle.test.mjs can load it directly. Dates are
// YYYY-MM-DD day keys, counted in whole UTC days so a clock change never
// makes a day go missing or repeat.

export type PersonSlot = 'user_1' | 'user_2';

export interface PeriodEntry {
  id: string;
  /** Whose period this is. */
  person: PersonSlot;
  /** First day, YYYY-MM-DD. */
  start: string;
  /** Last day, inclusive. Missing while the period is still going. */
  end?: string;
  /** Who logged it. */
  loggedBy: PersonSlot;
}

export const DEFAULT_CYCLE_LENGTH = 28;
export const DEFAULT_PERIOD_LENGTH = 5;
// Gaps outside this range are a missed log or a typo, not a cycle.
export const MIN_CYCLE_LENGTH = 15;
export const MAX_CYCLE_LENGTH = 60;
export const MAX_PERIOD_LENGTH = 14;
/** Only the most recent gaps count, so the average follows recent changes. */
const RECENT_CYCLES = 6;

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDayKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const m = DAY_KEY.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function toDayNumber(key: string): number {
  const m = DAY_KEY.exec(key)!;
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86_400_000;
}

function fromDayNumber(n: number): string {
  const d = new Date(n * 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(key: string, days: number): string {
  return fromDayNumber(toDayNumber(key) + days);
}

/** Whole days from `from` to `to`: positive when `to` is later. */
export function daysBetween(from: string, to: string): number {
  return toDayNumber(to) - toDayNumber(from);
}

/** One person's entries, valid ones only, oldest first. */
export function entriesFor(entries: PeriodEntry[], person: PersonSlot): PeriodEntry[] {
  return entries
    .filter((e) => e.person === person && isDayKey(e.start) && (e.end === undefined || isDayKey(e.end)))
    .sort((a, b) => daysBetween(b.start, a.start));
}

/** The average gap between period starts, from the most recent cycles. */
export function averageCycleLength(entries: PeriodEntry[], person: PersonSlot): number {
  const mine = entriesFor(entries, person);
  const gaps: number[] = [];
  for (let i = 1; i < mine.length; i++) {
    const gap = daysBetween(mine[i - 1].start, mine[i].start);
    if (gap >= MIN_CYCLE_LENGTH && gap <= MAX_CYCLE_LENGTH) gaps.push(gap);
  }
  const recent = gaps.slice(-RECENT_CYCLES);
  if (recent.length === 0) return DEFAULT_CYCLE_LENGTH;
  return Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
}

/** The average number of days a finished period lasted. */
export function averagePeriodLength(entries: PeriodEntry[], person: PersonSlot): number {
  const lengths = entriesFor(entries, person)
    .filter((e) => e.end !== undefined)
    .map((e) => daysBetween(e.start, e.end!) + 1)
    .filter((n) => n >= 1 && n <= MAX_PERIOD_LENGTH)
    .slice(-RECENT_CYCLES);
  if (lengths.length === 0) return DEFAULT_PERIOD_LENGTH;
  return Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length);
}

/** The last day of an entry: its end, or its expected end while it is still going. */
function lastDayOf(entry: PeriodEntry, periodLength: number): string {
  if (entry.end !== undefined && daysBetween(entry.start, entry.end) >= 0) {
    return daysBetween(entry.start, entry.end) < MAX_PERIOD_LENGTH ? entry.end : addDays(entry.start, MAX_PERIOD_LENGTH - 1);
  }
  return addDays(entry.start, periodLength - 1);
}

/** Every logged period day for one person. */
export function periodDays(entries: PeriodEntry[], person: PersonSlot): Set<string> {
  const length = averagePeriodLength(entries, person);
  const days = new Set<string>();
  for (const entry of entriesFor(entries, person)) {
    const last = lastDayOf(entry, length);
    for (let d = entry.start; daysBetween(d, last) >= 0; d = addDays(d, 1)) days.add(d);
  }
  return days;
}

/** The logged period that covers `day`, if any. */
export function periodCovering(entries: PeriodEntry[], person: PersonSlot, day: string): PeriodEntry | undefined {
  const length = averagePeriodLength(entries, person);
  return entriesFor(entries, person).find(
    (e) => daysBetween(e.start, day) >= 0 && daysBetween(day, lastDayOf(e, length)) >= 0
  );
}

/**
 * The next expected period starts, from the latest logged one.
 *
 * If no period was logged for more than a whole cycle, the earlier dates are
 * assumed missed rather than predicted in the past forever. Only the first
 * date can be before `today`, which means the period is late.
 */
export function predictNextStarts(
  entries: PeriodEntry[],
  person: PersonSlot,
  today: string,
  count = 3
): string[] {
  const mine = entriesFor(entries, person);
  if (mine.length === 0) return [];
  const cycle = averageCycleLength(entries, person);
  let next = addDays(mine[mine.length - 1].start, cycle);
  while (daysBetween(next, today) >= cycle) next = addDays(next, cycle);
  return Array.from({ length: count }, (_, i) => addDays(next, i * cycle));
}

/** Predicted period days from today on, leaving out days already logged. */
export function predictedDays(entries: PeriodEntry[], person: PersonSlot, today: string, count = 3): Set<string> {
  const logged = periodDays(entries, person);
  const length = averagePeriodLength(entries, person);
  const days = new Set<string>();
  for (const start of predictNextStarts(entries, person, today, count)) {
    for (let i = 0; i < length; i++) {
      const d = addDays(start, i);
      if (daysBetween(today, d) >= 0 && !logged.has(d)) days.add(d);
    }
  }
  return days;
}

export type CycleStatus =
  | { kind: 'none' }
  | { kind: 'period'; day: number; start: string }
  | { kind: 'upcoming'; inDays: number; date: string }
  | { kind: 'late'; byDays: number; date: string };

/** Where one person is in their cycle today. */
export function cycleStatus(entries: PeriodEntry[], person: PersonSlot, today: string): CycleStatus {
  if (entriesFor(entries, person).length === 0) return { kind: 'none' };
  const current = periodCovering(entries, person, today);
  if (current) return { kind: 'period', day: daysBetween(current.start, today) + 1, start: current.start };
  const [next] = predictNextStarts(entries, person, today, 1);
  const inDays = daysBetween(today, next);
  return inDays >= 0 ? { kind: 'upcoming', inDays, date: next } : { kind: 'late', byDays: -inDays, date: next };
}

/** The period still going on `day` (no end logged yet), if any. */
export function openPeriod(entries: PeriodEntry[], person: PersonSlot, day: string): PeriodEntry | undefined {
  return [...entriesFor(entries, person)]
    .reverse()
    .find(
      (e) =>
        e.end === undefined &&
        daysBetween(e.start, day) >= 0 &&
        daysBetween(e.start, day) < MAX_PERIOD_LENGTH
    );
}

/**
 * Logs a period starting on `start`. A start already inside a logged period
 * for the same person changes nothing, so a double tap cannot log it twice.
 */
export function logPeriodStart(
  entries: PeriodEntry[],
  entry: { id: string; person: PersonSlot; start: string; loggedBy: PersonSlot }
): PeriodEntry[] {
  if (!isDayKey(entry.start)) return entries;
  if (periodCovering(entries, entry.person, entry.start)) return entries;
  return [...entries, { id: entry.id, person: entry.person, start: entry.start, loggedBy: entry.loggedBy }];
}

/** Marks the period going on `end` as finished that day. */
export function logPeriodEnd(entries: PeriodEntry[], person: PersonSlot, end: string): PeriodEntry[] {
  if (!isDayKey(end)) return entries;
  const open = openPeriod(entries, person, end);
  if (!open) return entries;
  return entries.map((e) => (e.id === open.id ? { ...e, end } : e));
}

export function removePeriod(entries: PeriodEntry[], id: string): PeriodEntry[] {
  return entries.filter((e) => e.id !== id);
}

/** Whose cycle to show first: whoever logged most recently, else you. */
export function defaultPerson(entries: PeriodEntry[], me: PersonSlot): PersonSlot {
  const valid = entries.filter((e) => isDayKey(e.start));
  if (valid.length === 0) return me;
  return valid.reduce((latest, e) => (daysBetween(latest.start, e.start) > 0 ? e : latest)).person;
}
