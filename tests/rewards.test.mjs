import { env } from 'node:process';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IDBFactory } from 'fake-indexeddb';
import { achievements, defaultRewardSettings, calendarDate, emptyRewards, goalProgress, levelFor, rewardAttempt, rewardRound, weekDates } from '../src/reward-engine.ts';
import { readRewards, resetRewards, writeRewardSettings } from '../src/reward-repository.ts';
import { mastery } from '../src/mastery.ts';
import { exportStatistics, importStatistics } from '../src/backup.ts';
import { openDatabase } from '../src/storage.ts';
import { recordAttempt, recordRound, resetStatistics } from '../src/statistics.ts';

const day = '2026-03-29';
const timestamp = Date.UTC(2026, 2, 29, 12);
const attempt = (id, fields = {}) => ({
  id: String(id), roundId: 'r', sessionId: 's1', mode: 'notes', key: 'C-Dur', clef: 'treble',
  category: 'C', outcome: 'correct', duration: 1000, timestamp, localDate: day, ...fields,
});

test('Levelkurve, Titel und Erfolgskatalog haben eindeutige Grenzen', () => {
  assert.equal(levelFor(99).level, 1);
  assert.equal(levelFor(100).level, 2);
  assert.equal(levelFor(337).level, 2);
  assert.equal(levelFor(338).level, 3);
  assert.equal(levelFor(338).points, 0);
  assert.ok(levelFor(10000).level > 5);
  assert.ok(achievements.length >= 40);
  assert.equal(new Set(achievements.map(badge => badge.id)).size, achievements.length);
});

test('Private XP für Antworten bleiben bei Abbruch, Transaktionsduplikaten und erneutem Öffnen korrekt', async () => {
  globalThis.indexedDB = new IDBFactory();
  let db = await openDatabase();
  const tab = await openDatabase();
  await writeRewardSettings(db, { day: { type: 'answers', target: 1 }, week: { type: 'answers', target: 2 } });
  await Promise.all([recordAttempt(db, attempt('a')), recordAttempt(tab, attempt('a'))]);
  await recordAttempt(db, attempt('b', { outcome: 'wrong', roundId: 'r2' }));
  await recordAttempt(db, attempt('c', { outcome: 'timeout', roundId: 'r2' }));
  assert.equal((await readRewards(tab)).state.total, 74);
  const completed = { id: 'r', mode: 'notes', timestamp, duration: 1000 };
  await Promise.all([recordRound(db, completed, 1), recordRound(tab, completed, 1)]);
  assert.equal((await readRewards(tab)).state.total, 84);
  assert.equal(await recordRound(db, { ...completed, id: 'r2' }, 5), false);
  await resetStatistics(db, 'day', 'all', 's1', day);
  await resetStatistics(db, 'session', 'all', 's1', day);
  assert.equal((await readRewards(db)).state.total, 84);
  assert.ok((await readRewards(db)).state.badges['rounds-1']);
  db.close();
  tab.close();
  db = await openDatabase();
  assert.equal((await readRewards(db)).state.total, 84);
  const backup = await exportStatistics(db);
  const malformed = globalThis.structuredClone(backup);
  delete malformed.rewards.state.paid;
  await assert.rejects(importStatistics(db, malformed), /Belohnungsdaten/);
  await resetStatistics(db, 'lifetime', 'notes', 's1', day);
  assert.ok((await readRewards(db)).state.badges['rounds-1']);
  await importStatistics(db, backup);
  assert.deepEqual(await exportStatistics(db), backup);
  await resetRewards(db);
  assert.equal((await exportStatistics(db)).records.attempts.length, 3);
  assert.equal((await readRewards(db)).state.total, 0);
  assert.equal((await readRewards(db)).state.paid['day:' + day], true);
  await recordAttempt(db, attempt('late-old-event'));
  assert.equal((await readRewards(db)).state.total, 0);
  await resetStatistics(db, 'all', 'all', 's1', day);
  assert.equal((await exportStatistics(db)).records.attempts.length, 0);
  assert.equal((await readRewards(db)).settings.day.target, 1);
  db.close();
});

test('Wochenziele verwenden Kalendertage über beide Zeitumstellungen und überlappende Wochen', () => {
  assert.deepEqual(weekDates(day), ['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', day]);
  assert.equal(weekDates('2026-10-25')[0], '2026-10-19');
  assert.equal(weekDates(day, true)[0], day);
  const state = emptyRewards();
  const settings = { ...defaultRewardSettings, week: { type: 'days', target: 1 } };
  assert.equal(rewardAttempt(state, attempt('a'), settings).week, 50);
  assert.equal(rewardAttempt(state, attempt('b'), { ...settings, sunday: true }).week, undefined);
  const next = attempt('c', { localDate: '2026-03-30', timestamp: timestamp + 86400000 });
  assert.equal(rewardAttempt(state, next, settings).week, 50);
  assert.equal(goalProgress(state, settings.week, weekDates(next.localDate)), 1);
});

test('Vergleichbare Bestleistungen brauchen mindestens zehn Antworten und getrennte Einstellungen', () => {
  const state = emptyRewards();
  function round(difficulty, count, correct, duration = 1000) {
    const attempts = Array.from({ length: count }, (_, index) => attempt(index, {
      duration, outcome: index < correct ? 'correct' : 'wrong',
    }));
    return rewardRound(state, { id: 'r', mode: 'notes', timestamp, difficulty, totals: { count, correct } }, attempts, defaultRewardSettings);
  }
  assert.equal(round('C', 9, 8).best, undefined);
  assert.equal(round('C', 10, 9).best, undefined);
  assert.equal(round('Gb', 10, 10).best, undefined);
  assert.equal(round('C', 10, 9, 950).best, undefined);
  assert.equal(round('C', 10, 9, 900).best, 15);
  assert.equal(round('C', 10, 10).best, 15);
  assert.equal(round('C', 10, 10).best, undefined);
});

test('Meisterschaft fordert Wiederholung, frische Genauigkeit, Varianten und drei Sessions', () => {
  const fixture = Array.from({ length: 60 }, (_, index) => attempt(index, {
    timestamp: timestamp + index, category: ['C', 'D', 'E', 'F', 'G', 'A', 'H'][index % 7], sessionId: 's' + index % 3,
  }));
  const c = rows => mastery(rows).find(skill => skill.id === 'C');
  assert.equal(c([]).score, 0);
  assert.ok(c(fixture.slice(0, 49)).score < 90);
  assert.ok(c(fixture.map(row => ({ ...row, sessionId: 'same' }))).score < 90);
  assert.ok(c(fixture.map(row => ({ ...row, category: 'C' }))).score < 90);
  assert.equal(c(fixture).score, 100);
  assert.ok(c(fixture.map((row, index) => ({ ...row, outcome: index >= 56 ? 'wrong' : 'correct' }))).score < 90);
  assert.equal(c(fixture.map(row => ({ ...row, duration: 100000 }))).score, 100);
});


test('Kalendertage folgen der lokalen Zeitzone vor und nach beiden Zeitumstellungen', () => {
  const prior = env.TZ;
  try {
    env.TZ = 'Europe/Berlin';
    assert.equal(calendarDate(Date.parse('2026-03-28T22:30:00Z')), '2026-03-28');
    assert.equal(calendarDate(Date.parse('2026-03-29T22:30:00Z')), '2026-03-30');
    assert.equal(calendarDate(Date.parse('2026-10-24T22:30:00Z')), '2026-10-25');
    assert.equal(calendarDate(Date.parse('2026-10-25T22:30:00Z')), '2026-10-25');
  } finally {
    if (prior === undefined) delete env.TZ;
    else env.TZ = prior;
  }
});
