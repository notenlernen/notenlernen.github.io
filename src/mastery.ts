import { letters, keys, germanName, keyAlteration } from './music.ts';
import { keyId } from './reward-engine.ts';
import type { Attempt } from './statistics.ts';
import type { TrainingMode } from './adaptive.ts';

export const masteryConfig = {
  minimum: 50, current: 30, accuracy: 0.9, sessions: 3, repetitions: 2,
  thresholds: [25, 50, 75, 90], weights: [0.35, 0.45, 0.20],
} as const;

export interface Skill {
  id: string;
  type: 'clef' | 'key' | 'key-clef' | 'note' | 'mode' | 'number' | 'quality';
  name: string;
  variants: number;
  mode: TrainingMode;
  key?: string;
  clef?: 'treble' | 'bass';
}

const clefs = ['treble', 'bass'] as const;
const notes = letters.flatMap(letter => ([-1, 0, 1] as const).map(alteration => germanName(letter, alteration)));
const scaleNames = new Map(keys.map(key => [
  key.id, new Set(letters.map(letter => germanName(letter, keyAlteration(key, letter)))),
]));
export const skills: Skill[] = [
  ...clefs.map(clef => ({ id: clef, type: 'clef' as const, name: clef, variants: 7, mode: 'notes' as const, clef })),
  ...keys.flatMap(({ id }) => [
    { id, type: 'key' as const, name: id, variants: 7, mode: 'notes' as const, key: id },
    ...clefs.map(clef => ({ id: id + ':' + clef, type: 'key-clef' as const, name: id, variants: 7, mode: 'notes' as const, key: id, clef })),
  ]),
  ...notes.map(name => ({ id: 'note:' + name, type: 'note' as const, name, variants: 2, mode: 'notes' as const })),
  ...(['intervals', 'ear'] as const).flatMap(mode => [
    { id: mode, type: 'mode' as const, name: mode, variants: 8, mode },
    ...Array.from({ length: 8 }, (_, index) => ({
      id: mode + ':number:' + (index + 1), type: 'number' as const, name: String(index + 1), variants: 2, mode,
    })),
    ...['rein', 'klein', 'groß', 'vermindert', 'übermäßig', 'Tritonus'].filter(name =>
      mode === 'ear' ? !['vermindert', 'übermäßig'].includes(name) : name !== 'Tritonus',
    ).map(name => ({ id: mode + ':quality:' + name, type: 'quality' as const, name, variants: 2, mode })),
  ]),
];

function dimensions(attempt: Attempt): [string, string][] {
  const { mode, clef, category, intervalNumber, intervalQuality } = attempt;
  const key = keyId(attempt);
  const position = attempt.variant ?? category;
  if (mode === 'notes') {
    const list: [string, string][] = [['note:' + category, position]];
    if (clef) list.push([clef, category]);
    if (key && scaleNames.get(key)?.has(category)) {
      list.push([key, category]);
      if (clef) list.push([key + ':' + clef, category]);
    }
    return list;
  }
  const list: [string, string][] = [[mode, String(intervalNumber ?? category)]];
  if (intervalNumber) list.push([mode + ':number:' + intervalNumber, position]);
  if (intervalQuality) list.push([mode + ':quality:' + intervalQuality, position]);
  return list;
}

export function mastery(attempts: readonly Attempt[]) {
  const evidence = new Map<string, { count: number; correct: number; current: boolean[]; sessions: Set<string>; variants: Map<string, number> }>();
  const ordered = [...attempts].sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));
  for (const attempt of ordered) {
    for (const [id, variant] of dimensions(attempt)) {
      const row = evidence.get(id) ?? { count: 0, correct: 0, current: [], sessions: new Set<string>(), variants: new Map<string, number>() };
      const correct = attempt.outcome === 'correct';
      row.count++;
      row.correct += Number(correct);
      row.current.push(correct);
      if (row.current.length > masteryConfig.current) row.current.shift();
      if (correct) {
        if (row.sessions.size < masteryConfig.sessions) row.sessions.add(attempt.sessionId);
        row.variants.set(variant, Math.min(masteryConfig.repetitions, (row.variants.get(variant) ?? 0) + 1));
      }
      evidence.set(id, row);
    }
  }
  return skills.map(skill => {
    const row = evidence.get(skill.id);
    if (!row) return { ...skill, score: 0, count: 0 };
    const recent = row.current.filter(Boolean).length / row.current.length;
    const history = row.correct / row.count;
    const coverage = Math.min(1, [...row.variants.values()].filter(count => count >= masteryConfig.repetitions).length / skill.variants);
    const volume = Math.min(1, row.count / masteryConfig.minimum);
    const [historicalWeight, recentWeight, coverageWeight] = masteryConfig.weights;
    const score = Math.round(100 * volume * (historicalWeight * history + recentWeight * recent + coverageWeight * coverage));
    const eligible = row.count >= masteryConfig.minimum && recent >= masteryConfig.accuracy &&
      row.sessions.size >= masteryConfig.sessions && coverage === 1;
    return { ...skill, count: row.count, score: Math.max(1, Math.min(score, eligible ? 100 : 89)) };
  });
}
