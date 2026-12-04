import { accidentalMark, chromaticHeight, diatonicPitches, keyAlteration, letters, pick, shuffle } from './music.ts';
import type { AccidentalMark, Clef, Key, Note } from './music.ts';

export type Direction = 'up' | 'down';
export type IntervalMode = 'number' | 'quality';
export type Quality = 'rein' | 'klein' | 'groß' | 'vermindert' | 'übermäßig';

const names = ['Prime', 'Sekunde', 'Terz', 'Quarte', 'Quinte', 'Sexte', 'Septime', 'Oktave'] as const;
const majorOrPerfect = [0, 2, 4, 5, 7, 9, 11, 12];
const perfectNumbers = new Set([1, 4, 5, 8]);

export interface Interval {
  number: number;
  semitones: number;
  quality: Quality;
}

function step(note: Note): number {
  return note.octave * 7 + letters.indexOf(note.letter);
}

export function measureInterval(first: Note, second: Note): Interval | undefined {
  const number = Math.abs(step(second) - step(first)) + 1;
  if (number > names.length) return;
  const semitones = Math.abs(chromaticHeight(second) - chromaticHeight(first));
  const difference = semitones - majorOrPerfect[number - 1];
  const quality = perfectNumbers.has(number)
    ? ({ '-1': 'vermindert', 0: 'rein', 1: 'übermäßig' } as const)[difference as -1 | 0 | 1]
    : ({ '-2': 'vermindert', '-1': 'klein', 0: 'groß', 1: 'übermäßig' } as const)[difference as -2 | -1 | 0 | 1];
  if (quality) return { number, semitones, quality };
}

export interface IntervalQuestion {
  key: Key;
  clef: Clef;
  notes: [Note, Note];
  accidentals: [AccidentalMark, AccidentalMark];
  interval: Interval;
  direction: Direction;
  options: string[];
  correct: string;
}

export function intervalAccidentals(key: Key, [first, second]: [Note, Note]): [AccidentalMark, AccidentalMark] {
  const secondImplied = step(first) === step(second) ? first.alteration : keyAlteration(key, second.letter);
  return [
    accidentalMark(first.alteration, keyAlteration(key, first.letter)),
    accidentalMark(second.alteration, secondImplied),
  ];
}

export interface IntervalFilter { number?: number; quality?: Quality }
export class UnavailableInterval extends Error {}

export function generateIntervalQuestion(
  selectedKeys: Key[],
  clefs: Clef[],
  directions: Direction[],
  mode: IntervalMode,
  random = Math.random,
  filter: IntervalFilter = {},
): IntervalQuestion {
  const preferred = { key: pick(selectedKeys, random), clef: pick(clefs, random) };
  const direction = pick(directions, random);
  const preferredNumber = filter.number ?? 1 + Math.floor(random() * names.length);
  const combinations = filter.number !== undefined || filter.quality
    ? [preferred, ...selectedKeys.flatMap(key => clefs.filter(clef => key !== preferred.key || clef !== preferred.clef).map(clef => ({ key, clef })))]
    : [preferred];
  const numbers = filter.quality && filter.number === undefined
    ? [preferredNumber, ...names.map((_, index) => index + 1).filter(number => number !== preferredNumber)]
    : [preferredNumber];
  for (const { key, clef } of combinations) {
    const pitches = diatonicPitches(key, clef);
    for (const number of numbers) {
      if (!Number.isInteger(number) || number < 1 || number > names.length) continue;
      const byQuality = new Map<Quality, { notes: [Note, Note]; interval: Interval }[]>();
      for (let firstIndex = 0; firstIndex + number - 1 < pitches.length; firstIndex++) {
        const first = pitches[firstIndex];
        const second = pitches[firstIndex + number - 1];
        const interval = measureInterval(first, second)!;
        if (filter.quality && interval.quality !== filter.quality) continue;
        const notes: [Note, Note] = direction === 'up' ? [first, second] : [second, first];
        const candidates = byQuality.get(interval.quality) ?? [];
        candidates.push({ notes, interval });
        byQuality.set(interval.quality, candidates);
      }
      if (!byQuality.size) continue;
      const { notes, interval } = pick(pick([...byQuality.values()], random), random);
      return intervalQuestion(key, clef, direction, mode, notes, interval, [...byQuality.keys()], random);
    }
  }
  throw new UnavailableInterval('No diatonic interval matches the selected settings.');
}

function intervalQuestion(
  key: Key, clef: Clef, direction: Direction, mode: IntervalMode, notes: [Note, Note],
  interval: Interval, available: Quality[], random: () => number,
): IntervalQuestion {
  const number = interval.number;
  const name = names[number - 1];
  const label = (quality: Quality, name: string) => `${quality}e ${name}`;
  const correct = mode === 'number' ? name : label(interval.quality, name);
  const distractors = mode === 'number'
    ? names.filter((other) => other !== name)
    : available.filter((quality) => quality !== interval.quality).map((quality) => label(quality, name));
  if (mode === 'quality') {
    for (const alternative of ['kleine Sekunde', 'große Terz', 'reine Quinte']) {
      if (distractors.length === 3) break;
      if (alternative !== correct && !distractors.includes(alternative)) distractors.push(alternative);
    }
  }
  return {
    key, clef, notes, interval, direction,
    accidentals: intervalAccidentals(key, notes),
    correct, options: shuffle([correct, ...shuffle(distractors, random).slice(0, 3)], random),
  };
}
