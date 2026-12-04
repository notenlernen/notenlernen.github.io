import { mastery } from './mastery.ts';
import { defaultRewardSettings, emptyRewards, pruneActivity, recordMasteryAchievements, rewardAttempt, rewardRound, type RewardSettings, type RewardState } from './reward-engine.ts';
import { isProfileEvidence } from './adaptive.ts';
import { idb, transaction } from './storage.ts';
import type { Attempt, RoundRecord } from './statistics.ts';

export const rewardStore = 'rewards';

function rewardDefaults(): RewardSettings {
  if (typeof document === 'undefined' || document.documentElement.lang !== 'en') return defaultRewardSettings;
  const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
    weekInfo?: { firstDay: number };
  };
  const firstDay = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;
  const sunday = firstDay === undefined ? ['US', 'CA', 'JP', 'PH'].includes(locale.region ?? '') : firstDay === 7;
  return { ...defaultRewardSettings, sunday };
}

export async function rewardSnapshot(tx: IDBTransaction): Promise<{ state: RewardState; settings: RewardSettings }> {
  const [state, settings] = await Promise.all([
    idb(tx.objectStore(rewardStore).get('state')),
    idb(tx.objectStore('settings').get('rewards')),
  ]);
  return { state: state ?? emptyRewards(), settings: settings ?? rewardDefaults() };
}

export function readRewards(database: IDBDatabase) {
  return transaction(database, [rewardStore, 'settings'], 'readonly', rewardSnapshot);
}

export async function writeRewardSettings(database: IDBDatabase, patch: Partial<RewardSettings>): Promise<void> {
  await transaction(database, ['settings'], 'readwrite', async tx => {
    const store = tx.objectStore('settings');
    const prior: RewardSettings | undefined = await idb(store.get('rewards'));
    await idb(store.put({ ...(prior ?? rewardDefaults()), ...patch }, 'rewards'));
  });
}

export async function resetRewards(database: IDBDatabase): Promise<void> {
  await transaction(database, [rewardStore], 'readwrite', async tx => {
    const store = tx.objectStore(rewardStore);
    const old: RewardState | undefined = await idb(store.get('state'));
    const state = emptyRewards(Date.now());
    state.paid = old?.paid ?? {};
    state.paidBefore = old?.paidBefore ?? '';
    await idb(store.put(state, 'state'));
  });
}

export function migrateRewards(tx: IDBTransaction): void {
  const attempts = tx.objectStore('attempts').getAll();
  const rounds = tx.objectStore('roundSummaries').getAll();
  rounds.onsuccess = () => {
    const state = emptyRewards();
    const byRound = new Map<string, Attempt[]>();
    const timeline = [
      ...(attempts.result as Attempt[]).map(attempt => ({ timestamp: attempt.timestamp, attempt })),
      ...(rounds.result as RoundRecord[]).map(round => ({ timestamp: round.timestamp, round })),
    ].sort((a, b) => a.timestamp - b.timestamp);
    for (const event of timeline) {
      if ('attempt' in event) {
        const { attempt } = event;
        if (!isProfileEvidence(attempt) || !Number.isFinite(attempt.timestamp) || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(attempt.localDate)) continue;
        rewardAttempt(state, attempt, defaultRewardSettings, true);
        const entries = byRound.get(attempt.roundId) ?? [];
        entries.push(attempt);
        byRound.set(attempt.roundId, entries);
      } else {
        const entries = byRound.get(event.round.id);
        if (entries?.length === event.round.totals?.count) rewardRound(state, event.round, entries!, defaultRewardSettings, true);
      }
    }
    const valid = [...byRound.values()].flat();
    if (valid.length) {
      const mastered = mastery(valid).filter(skill => skill.score >= 90).length;
      recordMasteryAchievements(state, mastered, valid.reduce((latest, attempt) => Math.max(latest, attempt.timestamp), 0));
    }
    pruneActivity(state, Date.now());
    tx.objectStore(rewardStore).put(state, 'state');
  };
}
