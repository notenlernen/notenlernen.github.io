import { chromaticHeight, pick, shuffle, type Key } from './music.ts';
import { generateIntervalQuestion, type Direction, type IntervalFilter, type IntervalMode, type Quality } from './intervals.ts';

const intervals = [
  ['Prime', 'reine Prime'],
  ['Sekunde', 'kleine Sekunde'],
  ['Sekunde', 'große Sekunde'],
  ['Terz', 'kleine Terz'],
  ['Terz', 'große Terz'],
  ['Quarte', 'reine Quarte'],
  ['Tritonus', 'Tritonus'],
  ['Quinte', 'reine Quinte'],
  ['Sexte', 'kleine Sexte'],
  ['Sexte', 'große Sexte'],
  ['Septime', 'kleine Septime'],
  ['Septime', 'große Septime'],
  ['Oktave', 'reine Oktave'],
] as const;

export const samplePitches = [57, 60, 63, 66, 69, 72, 75] as const;
export type SamplePitch = typeof samplePitches[number];

export function sampleFor(pitch: number): { anchor: SamplePitch; rate: number } {
  const anchor = samplePitches.reduce((nearest, candidate) =>
    Math.abs(candidate - pitch) < Math.abs(nearest - pitch) ? candidate : nearest);
  return { anchor, rate: 2 ** ((pitch - anchor) / 12) };
}

export interface EarQuestion {
  pitches: [number, number];
  key?: Key;
  intervalNumber?: number;
  intervalQuality?: Quality | 'Tritonus';
  options: string[];
  correct: string;
}

export function generateEarQuestion(
  directions: Direction[],
  mode: IntervalMode,
  random = Math.random,
  selectedKeys: Key[] = [],
  filter: IntervalFilter = {},
): EarQuestion {
  if (selectedKeys.length) {
    const question = generateIntervalQuestion(selectedKeys, ['treble'], directions, mode, random, filter);
    const [first, second] = question.notes;
    const distance = Math.abs(chromaticHeight(second) - chromaticHeight(first));
    const column = mode === 'number' ? 0 : 1;
    const correct = intervals[distance][column];
    const options = [...new Set(intervals.map(names => names[column]))].filter(name => name !== correct);
    return {
      pitches: [chromaticHeight(first), chromaticHeight(second)],
      options: shuffle([correct, ...shuffle(options, random).slice(0, 3)], random), correct, key: question.key,
      intervalNumber: distance === 6 ? undefined : question.interval.number,
      intervalQuality: distance === 6 ? 'Tritonus' : question.interval.quality,
    };
  }
  const direction = pick(directions, random);
  const distance = Math.floor(random() * intervals.length);
  const low = samplePitches[0] + Math.floor(random() * (samplePitches.at(-1)! - samplePitches[0] - distance + 1));
  const high = low + distance;
  const column = mode === 'number' ? 0 : 1;
  const correct = intervals[distance][column];
  const options = [...new Set(intervals.map(names => names[column]))].filter(name => name !== correct);
  const [name, detail] = intervals[distance];
  const quality = detail.split(' ')[0];
  const size = ['Prime', 'Sekunde', 'Terz', 'Quarte', 'Quinte', 'Sexte', 'Septime', 'Oktave'].indexOf(name) + 1;
  return {
    intervalNumber: size || undefined,
    intervalQuality: quality === 'Tritonus' ? quality : quality.slice(0, -1) as Quality,
    pitches: direction === 'up' ? [low, high] : [high, low],
    correct,
    options: shuffle([correct, ...shuffle(options, random).slice(0, 3)], random),
  };
}
