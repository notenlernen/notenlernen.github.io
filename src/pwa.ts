import { t } from './language';
import { queueUpdate } from './round-lock';

const checkInterval = 60000;

async function latestWorker(): Promise<string> {
  const response = await fetch(`/version.json?check=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Version unavailable.');
  const { version } = await response.json();
  if (typeof version !== 'string' || !/^[a-f0-9]{64}$/.test(version)) throw new Error('Invalid release ID.');
  return new URL(`/sw-${version}.js`, location.origin).href;
}

export function setupPwa(status: HTMLElement): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  const workers = navigator.serviceWorker;
  let previousController = workers.controller?.scriptURL;
  let checking = false;
  let completeActivation: (() => void) | undefined;
  let target: string | undefined;
  const ready = () => {
    status.textContent = t('Diese App-Shell ist offline verfügbar. Die Klaviersamples sind gespeichert.', 'The app and piano samples are available offline.');
  };

  workers.addEventListener('controllerchange', () => {
    const controller = workers.controller?.scriptURL;
    if (!controller) return;
    const changed = previousController && previousController !== controller;
    previousController = controller;
    if (controller === target) completeActivation?.();
    if (changed) location.reload();
    else ready();
  });

  async function install(url: string): Promise<void> {
    if (workers.controller?.scriptURL === url) return;
    const registration = await workers.register(url, { updateViaCache: 'none' });
    const candidate = [registration.waiting, registration.installing, registration.active]
      .find(worker => worker?.scriptURL === url);
    if (!candidate) throw new Error('Worker installation did not start.');

    await new Promise<void>((resolve, reject) => {
      target = url;
      let activationRequested = false;
      const finish = (failed: boolean) => {
        window.clearTimeout(timer);
        candidate.removeEventListener('statechange', observe);
        completeActivation = undefined;
        target = undefined;
        if (failed) reject(new Error('Worker installation failed.'));
        else resolve();
      };
      const timer = window.setTimeout(() => {
        if (!activationRequested) finish(true);
      }, 30000);
      const observe = () => {
        if (candidate.state === 'redundant') finish(true);
        if (candidate.state === 'activated' && workers.controller?.scriptURL === url) finish(false);
        if (candidate.state !== 'installed' || activationRequested) return;
        if (!navigator.locks) { finish(false); return; }
        activationRequested = true;
        candidate.postMessage('activate-release');
      };
      completeActivation = () => finish(false);
      candidate.addEventListener('statechange', observe);
      observe();
    });
  }

  async function inspectVersion(): Promise<void> {
    if (checking || document.visibilityState === 'hidden' || !navigator.onLine) return;
    checking = true;
    try {
      const latest = await latestWorker();
      if (latest === workers.controller?.scriptURL) return;
      const registration = await workers.getRegistration();
      if (registration?.active?.scriptURL === latest) return;
      if (!registration?.active) {
        await install(latest);
        return;
      }
      status.textContent = t('Ein Update wird nach laufenden Runden automatisch installiert.', 'An update will install automatically after active rounds.');
      await queueUpdate(async () => {
        // The release may have changed while an active round held the lock.
        await install(await latestWorker());
      });
    } catch {
      status.textContent = workers.controller
        ? t('Das Update wird später erneut versucht.', 'The update will be retried later.')
        : t('Der Offline-Download konnte nicht abgeschlossen werden. Ein neuer Versuch folgt automatisch.', 'Offline download failed. It will retry automatically.');
    } finally {
      checking = false;
    }
  }

  if (workers.controller) ready();
  else status.textContent = t('Offline-Download wird vorbereitet.', 'Preparing offline download.');
  window.addEventListener('online', () => void inspectVersion());
  window.addEventListener('focus', () => void inspectVersion());
  document.addEventListener('visibilitychange', () => void inspectVersion());
  window.setInterval(() => void inspectVersion(), checkInterval);
  void inspectVersion();
}
