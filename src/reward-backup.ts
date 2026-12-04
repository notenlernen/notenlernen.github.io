import { goalTypes, type Goal, type RewardSettings, type RewardState } from './reward-engine.ts';
import { keys } from './music.ts';

type Row = Record<string, unknown>;
const object = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value);
const number = (value: unknown): value is number => typeof value === 'number' && value >= 0 && Number.isFinite(value);
const integer = (value: unknown): value is number => number(value) && Number.isSafeInteger(value);
const timestamp = (value: unknown): boolean => integer(value) && value <= 8.64e15;
const date = (value: unknown): boolean => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const label = (value: unknown): boolean => typeof value === 'string' && value.length > 0 && value.length <= 512;
const record = (value: unknown, key: (value: unknown) => boolean, entry: (value: unknown) => boolean, max = 50000): boolean =>
  object(value) && Object.keys(value).length <= max && Object.entries(value).every(([id, row]) =>
    !Object.hasOwn(Object.prototype, id) && key(id) && entry(row));
const array = (value: unknown, entry: (value: unknown) => boolean, max: number): boolean =>
  Array.isArray(value) && value.length <= max && value.every(entry) && new Set(value).size === value.length;
const key = (value: unknown): boolean => keys.some(key => key.id === value);
const clef = (value: unknown): boolean => value === 'treble' || value === 'bass';
const mode = (value: unknown): boolean => value === 'notes' || value === 'intervals' || value === 'ear';
const counterNames = ['total', 'answers', 'streak', 'maxStreak', 'rounds', 'perfect', 'improvements', 'speed', 'mastered', 'earCorrect'];

export function validGoal(value: unknown): value is Goal {
  return object(value) && goalTypes.some(type => type === value.type) && integer(value.target) &&
    value.target > 0 && value.target <= (value.type === 'days' ? 7 : 10000) &&
    (value.focus === undefined || (value.type === 'keys' ? key(value.focus) : value.type === 'clefs' && clef(value.focus)));
}

export function parseRewardBackup(value: unknown): { state: RewardState; settings: RewardSettings } {
  if (!object(value) || !object(value.state) || !object(value.settings)) throw new Error('Ungültige Belohnungsdaten.');
  const { state, settings } = value;
  const validActivity = (row: unknown): boolean => object(row) &&
    ['answers', 'correct', 'rounds', 'intervals', 'ear', 'weakness'].every(name => integer(row[name])) &&
    number(row.minutes) && record(row.keys, key, integer, 30) && record(row.clefs, clef, integer, 2);
  if (!(state.paidBefore === '' || date(state.paidBefore)) || !counterNames.every(name => integer(state[name])) || !timestamp(state.since) ||
      !record(state.clefs, clef, integer, 2) || !array(state.keys, key, 30) ||
      !array(state.intervals, label, 64) || !array(state.modes, mode, 3) || !array(state.days, date, 100) ||
      !record(state.activity, date, validActivity, 1000) ||
      !record(state.paid, id => typeof id === 'string' && /^(day|week):/.test(id) && date(id.split(':')[1]), row => row === true) ||
      !record(state.bests, label, row => object(row) && number(row.accuracy) && row.accuracy <= 1 &&
        (row.median === null || number(row.median)), 256) ||
      !record(state.recovery, label, row => object(row) && integer(row.misses) && row.misses <= 3 && integer(row.streak) &&
        (row.firstSession === undefined || label(row.firstSession)), 128) || !record(state.badges, label, timestamp, 1000) ||
      !['enabled', 'motion', 'audio', 'sunday'].every(name => typeof settings[name] === 'boolean') ||
      !(settings.day === null || validGoal(settings.day) && settings.day.type !== 'days') ||
      !(settings.week === null || validGoal(settings.week))) throw new Error('Ungültige Belohnungsdaten.');
  const stateFields = [...counterNames, 'since', 'clefs', 'keys', 'intervals', 'modes', 'days', 'activity', 'paid', 'paidBefore', 'bests', 'recovery', 'badges'];
  return {
    state: Object.fromEntries(stateFields.map(name => [name, state[name]])) as unknown as RewardState,
    settings: Object.fromEntries(['enabled', 'motion', 'audio', 'sunday', 'day', 'week'].map(name => [name, settings[name]])) as unknown as RewardSettings,
  };
}
