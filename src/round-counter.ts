import { language, t } from './language';
import { getDatabase, idb, transaction } from './storage';

const configured = import.meta.env.VITE_ROUND_COUNTER_URL?.trim();
const endpoint = configured && (/^https:\/\//i.test(configured) || /^http:\/\/(localhost|127\.0\.0\.1):\d+\//i.test(configured))
  ? configured
  : undefined;
export const counterConfigured = Boolean(endpoint);
const counts = document.querySelector<HTMLElement>('#community-count')!;
const format = new Intl.NumberFormat(language);
let refreshing = false;
let retryRequested = false;

export async function refreshCounter(): Promise<void> {
  if (!endpoint || !navigator.onLine) return;
  if (refreshing) {
    retryRequested = true;
    return;
  }
  refreshing = true;
  try {
    const database = await getDatabase();
    const queue = await transaction(database, ['publicRoundQueue'], 'readonly', tx =>
      idb(tx.objectStore('publicRoundQueue').getAllKeys()));
    for (const id of queue) {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }), credentials: 'omit', signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) break;
      await transaction(database, ['publicRoundQueue'], 'readwrite', tx =>
        idb(tx.objectStore('publicRoundQueue').delete(id)));
    }
    const response = await fetch(endpoint, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Counter unavailable.');
    const { today, total } = await response.json();
    if (!Number.isSafeInteger(today) || !Number.isSafeInteger(total) || today < 0 || total < today) return;
    counts.textContent = t(
      `Heute: ${format.format(today)} ${today === 1 ? 'Übungsrunde' : 'Übungsrunden'}. Insgesamt: ${format.format(total)}.`,
      `Today: ${format.format(today)} practice ${today === 1 ? 'round' : 'rounds'}. All time: ${format.format(total)}.`,
    );
    counts.hidden = false;
  } catch {
    // Keep training usable and retry unsent rounds on the next refresh.
    counts.hidden = true;
  } finally {
    refreshing = false;
    if (retryRequested) {
      retryRequested = false;
      void refreshCounter();
    }
  }
}

if (endpoint) {
  window.addEventListener('online', () => void refreshCounter());
  window.addEventListener('focus', () => void refreshCounter());
  window.addEventListener('offline', () => { counts.hidden = true; });
  window.setInterval(() => void refreshCounter(), 120000);
  void refreshCounter();
}
