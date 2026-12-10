import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  addDays,
  daysBetween,
  averageCycleLength,
  averagePeriodLength,
  periodDays,
  predictNextStarts,
  predictedDays,
  cycleStatus,
  openPeriod,
  logPeriodStart,
  logPeriodEnd,
  removePeriod,
  defaultPerson,
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
} from '../src/lib/features/cycle.ts';

const root = process.cwd();
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

const p = (id, start, end, person = 'user_2') => ({ id, person, start, end, loggedBy: person });

test('day arithmetic crosses months, years and clock changes', () => {
  assert.equal(addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  // The last Sunday of March: a 23-hour day in much of Europe.
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(daysBetween('2026-11-10', '2026-11-01'), -9);
});

test('with no history, sensible defaults', () => {
  assert.equal(averageCycleLength([], 'user_2'), DEFAULT_CYCLE_LENGTH);
  assert.equal(averagePeriodLength([], 'user_2'), DEFAULT_PERIOD_LENGTH);
  assert.deepEqual(predictNextStarts([], 'user_2', '2026-12-10'), []);
  assert.deepEqual(cycleStatus([], 'user_2', '2026-12-10'), { kind: 'none' });
});

test('averages come from the person’s own history, ignoring missed logs', () => {
  const entries = [
    p('a', '2026-08-01', '2026-08-04'), // 4 days
    p('b', '2026-08-31', '2026-09-05'), // gap 30, 6 days
    p('c', '2026-09-30', '2026-10-04'), // gap 30, 5 days
    p('d', '2026-12-28'), // gap 89: a missed month, not a cycle
    p('x', '2026-09-10', '2026-09-12', 'user_1'), // the other person's
  ];
  assert.equal(averageCycleLength(entries, 'user_2'), 30);
  assert.equal(averagePeriodLength(entries, 'user_2'), 5);
  assert.equal(averageCycleLength(entries, 'user_1'), DEFAULT_CYCLE_LENGTH);
});

test('logged days fill the period; an ongoing one runs to the expected length', () => {
  const entries = [p('a', '2026-11-29', '2026-12-02'), p('b', '2026-12-27')];
  const days = periodDays(entries, 'user_2');
  assert.ok(days.has('2026-11-29') && days.has('2026-12-02'));
  assert.ok(!days.has('2026-12-03'));
  // Ongoing: average finished length is 4, so 27th to 30th.
  assert.ok(days.has('2026-12-30'));
  assert.ok(!days.has('2026-12-31'));
});

test('predicts the next periods and marks them on the calendar from today on', () => {
  const entries = [p('a', '2026-10-01', '2026-10-05'), p('b', '2026-10-29', '2026-11-02'), p('c', '2026-11-26', '2026-11-30')];
  // Cycle 28, period 5.
  assert.deepEqual(predictNextStarts(entries, 'user_2', '2026-12-10'), ['2026-12-24', '2027-01-21', '2027-02-18']);
  assert.deepEqual(cycleStatus(entries, 'user_2', '2026-12-10'), { kind: 'upcoming', inDays: 14, date: '2026-12-24' });
  const predicted = predictedDays(entries, 'user_2', '2026-12-10', 1);
  assert.deepEqual([...predicted], ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
});

test('a period that has not come yet reads as late, until a whole cycle passes', () => {
  const entries = [p('a', '2026-10-01', '2026-10-05'), p('b', '2026-10-29', '2026-11-02')];
  assert.deepEqual(cycleStatus(entries, 'user_2', '2026-11-30'), { kind: 'late', byDays: 4, date: '2026-11-26' });
  // Two months without a log: the missed November date is assumed logged
  // late or skipped, so it counts from the most recent expected date instead
  // of reading "late by 73 days".
  assert.deepEqual(cycleStatus(entries, 'user_2', '2027-01-10'), { kind: 'late', byDays: 17, date: '2026-12-24' });
});

test('today inside a logged period says which day it is', () => {
  const entries = [p('a', '2026-12-08')];
  assert.deepEqual(cycleStatus(entries, 'user_2', '2026-12-10'), { kind: 'period', day: 3, start: '2026-12-08' });
  assert.equal(openPeriod(entries, 'user_2', '2026-12-10')?.id, 'a');
});

test('logging a start, an end and removing one', () => {
  let entries = [];
  entries = logPeriodStart(entries, { id: 'a', person: 'user_2', start: '2026-12-08', loggedBy: 'user_1' });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].loggedBy, 'user_1', 'either partner can log it');
  // A second tap inside the same period logs nothing new.
  entries = logPeriodStart(entries, { id: 'b', person: 'user_2', start: '2026-12-09', loggedBy: 'user_2' });
  assert.equal(entries.length, 1);
  entries = logPeriodEnd(entries, 'user_2', '2026-12-12');
  assert.equal(entries[0].end, '2026-12-12');
  // Nothing open any more, so another end changes nothing.
  assert.deepEqual(logPeriodEnd(entries, 'user_2', '2026-12-13'), entries);
  // Bad dates are ignored rather than stored.
  assert.deepEqual(logPeriodStart(entries, { id: 'c', person: 'user_2', start: '2026-02-30', loggedBy: 'user_2' }), entries);
  assert.deepEqual(removePeriod(entries, 'a'), []);
});

test('the calendar opens on whoever logged most recently', () => {
  assert.equal(defaultPerson([], 'user_1'), 'user_1');
  const entries = [p('a', '2026-10-01', undefined, 'user_1'), p('b', '2026-11-01', undefined, 'user_2')];
  assert.equal(defaultPerson(entries, 'user_1'), 'user_2');
});

test('period tracking is shared between both partners and lives on the calendar', () => {
  const store = read('src', 'lib', 'local-store.ts');
  assert.ok(store.includes("'cycle:',"), 'synced to both phones');
  const calendar = read('src', 'app', 'calendar', 'page.tsx');
  assert.ok(calendar.includes('`cycle:${data.couple.id}`'));
  assert.ok(calendar.includes('Period tracking'));
});
