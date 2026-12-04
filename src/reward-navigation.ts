import type { TrainingMode } from './adaptive';

export interface Exercise { mode: TrainingMode; key?: string; clef?: string; number?: number; quality?: string; adaptive?: boolean }
let exercise: Exercise | undefined;
export function takeExercise(mode: TrainingMode): Exercise | undefined {
  if (exercise?.mode !== mode) return;
  const selection = exercise;
  exercise = undefined;
  return selection;
}

export function queueExercise(selection: Exercise): void {
  exercise = selection;
}

export function rewardsChanged(): void {
  document.dispatchEvent(new Event('rewards-changed'));
}
