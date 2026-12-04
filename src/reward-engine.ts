import { trainingModes, type TrainingMode } from './adaptive.ts';
import { keys } from './music.ts';
import type { Attempt, RoundRecord } from './statistics.ts';

export const xp = { answer: 1, correct: 2, round: 10, best: 15, day: 20, week: 50, improvement: 3 } as const;
export type XpReason = keyof typeof xp;
export type Earnings = Partial<Record<XpReason, number>>;
export const titles = [
  [1, 'Notenlehrling', 'Note Apprentice'], [6, 'Notenentdecker', 'Note Explorer'],
  [11, 'Melodienkenner', 'Melody Scholar'], [21, 'Harmonieforscher', 'Harmony Explorer'],
  [36, 'Klangvirtuose', 'Sound Virtuoso'], [51, 'Maestro', 'Maestro'],
] as const;

const levelCurve = { base: 100, exponent: 1.25 };

export function levelFor(total: number) {
  let level = 1;
  let points = total;
  let next = levelCurve.base;
  while (points >= next) {
    points -= next;
    level++;
    next = Math.round(levelCurve.base * level ** levelCurve.exponent);
  }
  return { level, points, next, remaining: next - points, title: titles.filter(([threshold]) => level >= threshold).at(-1)! };
}

export const goalTypes = ['answers', 'correct', 'rounds', 'minutes', 'keys', 'clefs', 'intervals', 'ear', 'weakness', 'days'] as const;
export type GoalType = typeof goalTypes[number];
export type Period = 'day' | 'week';
export interface Goal { type: GoalType; target: number; focus?: string }
export interface RewardSettings {
  enabled: boolean;
  motion: boolean;
  audio: boolean;
  sunday: boolean;
  day: Goal | null;
  week: Goal | null;
}
export const defaultRewardSettings: RewardSettings = {
  enabled: true, motion: true, audio: false, sunday: false, day: null, week: null,
};
interface Activity {
  answers: number; correct: number; rounds: number; minutes: number;
  keys: Record<string, number>; clefs: Record<string, number>; intervals: number; ear: number; weakness: number;
}
interface Best { accuracy: number; median: number | null }
interface Recovery { misses: number; streak: number; firstSession?: string }
export interface RewardState {
  total: number;
  since: number;
  answers: number;
  streak: number;
  maxStreak: number;
  rounds: number;
  perfect: number;
  improvements: number;
  speed: number;
  mastered: number;
  earCorrect: number;
  clefs: Record<string, number>;
  keys: string[];
  intervals: string[];
  modes: TrainingMode[];
  days: string[];
  activity: Record<string, Activity>;
  paid: Record<string, true>;
  paidBefore: string;
  bests: Record<string, Best>;
  recovery: Record<string, Recovery>;
  badges: Record<string, number>;
}

export function emptyRewards(since = 0): RewardState {
  return {
    total: 0, since, answers: 0, streak: 0, maxStreak: 0, rounds: 0, perfect: 0, improvements: 0, speed: 0, mastered: 0,
    earCorrect: 0, clefs: {}, keys: [], intervals: [], modes: [], days: [], activity: {}, paid: {}, paidBefore: '',
    bests: {}, recovery: {}, badges: {},
  };
}

export function keyId(attempt: Attempt): string | undefined {
  return keys.find(key => key.label === attempt.key || key.id === attempt.key)?.id;
}

export function calendarDate(time: number): string {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((value, index) => String(value).padStart(index ? 2 : 4, '0')).join('-');
}

export function weekDates(day: string, sunday = false): string[] {
  const date = new Date(day + 'T12:00:00Z');
  const start = (date.getUTCDay() + (sunday ? 0 : 6)) % 7;
  date.setUTCDate(date.getUTCDate() - start);
  return Array.from({ length: 7 }, () => {
    const value = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 1);
    return value;
  });
}

function activity(state: RewardState, day: string): Activity {
  return state.activity[day] ??= { answers: 0, correct: 0, rounds: 0, minutes: 0, keys: {}, clefs: {}, intervals: 0, ear: 0, weakness: 0 };
}

export function goalProgress(state: RewardState, goal: Goal, dates: string[]): number {
  return dates.reduce((total, date) => {
    const day = state.activity[date];
    if (!day) return total;
    if (goal.type === 'days') return total + Number(day.answers > 0);
    if (goal.type === 'minutes') return total + day.minutes / 60000;
    if (goal.type === 'keys' || goal.type === 'clefs') {
      const counts = day[goal.type];
      return total + (goal.focus ? counts[goal.focus] ?? 0 : Object.values(counts).reduce((a, b) => a + b, 0));
    }
    return total + day[goal.type];
  }, 0);
}

function add(state: RewardState, earnings: Earnings, reason: XpReason): void {
  state.total += xp[reason];
  earnings[reason] = (earnings[reason] ?? 0) + xp[reason];
}

function goals(state: RewardState, settings: RewardSettings, day: string, earnings: Earnings): void {
  for (const period of ['day', 'week'] as const) {
    const goal = settings[period];
    const dates = period === 'day' ? [day] : weekDates(day, settings.sunday);
    // Mark all seven dates to prevent an overlapping weekly award after a region change.
    if (!goal || dates[0] < state.paidBefore || dates.some(date => state.paid[period + ':' + date]) || goalProgress(state, goal, dates) < goal.target) continue;
    for (const date of dates) state.paid[period + ':' + date] = true;
    add(state, earnings, period);
  }
}

function distinct<T>(values: T[], value: T): void {
  if (!values.includes(value)) values.push(value);
}

export function rewardAttempt(state: RewardState, attempt: Attempt, settings: RewardSettings, historical = false): Earnings {
  const earnings: Earnings = {};
  if (!settings.enabled || attempt.timestamp <= state.since) return earnings;
  if (attempt.outcome === 'timeout') {
    state.streak = 0;
    return earnings;
  }
  const right = attempt.outcome === 'correct';
  const key = keyId(attempt);
  const day = activity(state, attempt.localDate);
  add(state, earnings, 'answer');
  state.answers++;
  day.answers++;
  day.minutes += attempt.activeMs ?? 0;
  if (state.days.length < 100) distinct(state.days, attempt.localDate);
  distinct(state.modes, attempt.mode);
  if (key) {
    distinct(state.keys, key);
    day.keys[key] = (day.keys[key] ?? 0) + 1;
  }
  if (attempt.clef) day.clefs[attempt.clef] = (day.clefs[attempt.clef] ?? 0) + 1;
  if (attempt.mode === 'intervals' || attempt.mode === 'ear') day[attempt.mode]++;
  if (right) {
    add(state, earnings, 'correct');
    day.correct++;
    state.streak++;
    state.maxStreak = Math.max(state.maxStreak, state.streak);
    if (attempt.mode === 'ear') state.earCorrect++;
    if (attempt.mode === 'notes' && attempt.clef) state.clefs[attempt.clef] = (state.clefs[attempt.clef] ?? 0) + 1;
    if (attempt.interval) distinct(state.intervals, attempt.mode + ':' + (attempt.intervalNumber ?? attempt.interval));
  } else state.streak = 0;
  const dimension = attempt.mode + ':' + attempt.category;
  const known = state.recovery[dimension];
  if (known || Object.keys(state.recovery).length < 128) {
    const recovery = state.recovery[dimension] ??= { misses: 0, streak: 0 };
    if (recovery.misses >= 3) day.weakness++;
    if (!right) {
      recovery.misses = Math.min(3, recovery.misses + 1);
      recovery.streak = 0;
      delete recovery.firstSession;
    } else if (recovery.misses >= 3) {
      recovery.firstSession ??= attempt.sessionId;
      recovery.streak++;
      if (recovery.streak >= 5 && recovery.firstSession !== attempt.sessionId) {
        delete state.recovery[dimension];
        state.improvements++;
        if (!historical) add(state, earnings, 'improvement');
      }
    }
  }
  if (!historical) goals(state, settings, attempt.localDate, earnings);
  unlock(state, attempt.timestamp);
  return earnings;
}

export function rewardRound(
  state: RewardState, round: RoundRecord, attempts: Attempt[], settings: RewardSettings, historical = false,
): Earnings {
  const earnings: Earnings = {};
  if (!settings.enabled || !attempts.length || attempts.some(attempt => attempt.timestamp <= state.since)) return earnings;
  add(state, earnings, 'round');
  state.rounds++;
  const date = calendarDate(round.timestamp);
  activity(state, date).rounds++;
  const { count, correct } = round.totals;
  if (count === correct) state.perfect++;
  if (!historical && round.difficulty && count >= 10) {
    const accuracy = correct / count;
    const durations = attempts.filter(attempt => attempt.outcome === 'correct').map(attempt => attempt.duration).sort((a, b) => a - b);
    const middle = Math.floor(durations.length / 2);
    const median = accuracy >= 0.9 ? (durations[middle] + durations[Math.floor((durations.length - 1) / 2)]) / 2 : null;
    const prior = state.bests[round.difficulty];
    if (prior) {
      const faster = median !== null && prior.median !== null && accuracy >= prior.accuracy && median < prior.median * 0.95;
      if (accuracy > prior.accuracy || faster) add(state, earnings, 'best');
      if (faster) state.speed++;
      if (accuracy > prior.accuracy || faster || prior.median === null && median !== null && accuracy === prior.accuracy) {
        state.bests[round.difficulty] = { accuracy, median };
      }
    } else if (Object.keys(state.bests).length < 256) state.bests[round.difficulty] = { accuracy, median };
  }
  if (!historical) goals(state, settings, date, earnings);
  unlock(state, round.timestamp);
  return earnings;
}

export function pruneActivity(state: RewardState, now: number): void {
  const cutoff = calendarDate(now - 35 * 86400000);
  for (const date of Object.keys(state.activity)) if (date < cutoff) delete state.activity[date];
  const closed = calendarDate(now - 90 * 86400000);
  if (closed > state.paidBefore) state.paidBefore = closed;
  for (const period of Object.keys(state.paid)) {
    if (period.slice(period.indexOf(':') + 1) < state.paidBefore) delete state.paid[period];
  }
}

interface Badge {
  id: string;
  category: string;
  symbol: string;
  de: string;
  en: string;
  target: number;
  value: (state: RewardState) => number;
}

const symbols = ['♩', '♪', '♫', '♬', '♮', '♯', '♭', '𝄞', '𝄢', '𝄐', '𝄆', '𝄇'];
function series(category: string, de: string, en: string, targets: number[], value: Badge['value']): Badge[] {
  return targets.map((target, index) => ({
    id: category + '-' + target, category, symbol: symbols[index % symbols.length],
    de: de.replace('{}', String(target)), en: en.replace('{}', String(target)), target, value,
  }));
}
export const achievements = [
  ...series('start', '{} Aufgabe beantwortet', '{} question answered', [1], state => state.answers),
  ...series('rounds', '{} Runde(n) beendet', '{} rounds completed', [1, 10, 50], state => state.rounds),
  ...series('practice', '{} Aufgaben beantwortet', '{} questions answered', [10, 100, 500, 1000, 5000, 10000], state => state.answers),
  ...series('perfect', '{} fehlerfreie Runde(n)', '{} perfect rounds', [1, 5, 25], state => state.perfect),
  ...series('streak', '{} richtige Antworten in Folge', '{} correct answers in a row', [5, 10, 25], state => state.maxStreak),
  ...series('speed', '{} schnellere Bestleistung(en)', '{} personal speed records', [1, 5], state => state.speed),
  ...series('treble', '{} richtige Noten im Violinschlüssel', '{} correct treble notes', [100, 500, 1000], state => state.clefs.treble ?? 0),
  ...series('bass', '{} richtige Noten im Bassschlüssel', '{} correct bass notes', [100, 500, 1000], state => state.clefs.bass ?? 0),
  ...series('key', '{} Tonarten trainiert', '{} keys practised', [1, 5, 10, 15, 30], state => state.keys.length),
  ...series('interval', '{} Intervalltypen erkannt', '{} interval types identified', [1, 3, 5, 8, 12], state => state.intervals.length),
  ...series('ear', '{} richtige Gehörübungen', '{} correct ear exercises', [10, 50, 100, 500], state => state.earCorrect),
  ...series('variety', '{} Trainingsmodi genutzt', '{} training modes used', [trainingModes.length], state => state.modes.length),
  ...series('days', 'An {} Tagen trainiert', 'Practised on {} days', [7, 30, 100], state => state.days.length),
  ...series('growth', '{} frühere Schwachstelle(n) überwunden', '{} previous weaknesses overcome', [1, 5], state => state.improvements),
  ...series('mastery', '{} Fähigkeiten gemeistert', '{} skills mastered', [1, 3, 10], state => state.mastered),
  ...series('level', 'Level {} erreicht', 'Reached level {}', [5, 10, 20, 35, 50, 100], state => levelFor(state.total).level),
];

function unlock(state: RewardState, timestamp: number): void {
  for (const badge of achievements) {
    if (state.badges[badge.id] === undefined && badge.value(state) >= badge.target) state.badges[badge.id] = timestamp;
  }
}

export function recordMasteryAchievements(state: RewardState, mastered: number, timestamp: number): void {
  if (mastered <= state.mastered) return;
  state.mastered = mastered;
  unlock(state, timestamp);
}
