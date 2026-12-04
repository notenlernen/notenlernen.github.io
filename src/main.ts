import { calendarDate } from './reward-engine';
import './style.css';
import { getDatabase, isTheme, readTheme, writeTheme } from './storage';
import { setupPwa } from './pwa';
import { showTrainer } from './trainer';
import { showStatistics } from './statistics-ui';
import { languageLink, t } from './language';

const areas = [
  { id: 'notennamen', title: t('Notennamen', 'Note names'), description: t('Welche Note siehst du?', 'Which note do you see?') },
  { id: 'visuelle-intervalle', title: t('Visuelle Intervalle', 'Visual intervals'), description: t('Wie weit liegen die beiden Noten auseinander?', 'How far apart are the two notes?') },
  { id: 'gehoerintervalle', title: t('Gehörintervalle', 'Ear training'), description: t('Hör dir die beiden Töne an. Wie weit liegen sie auseinander?', 'Listen to the two notes. How far apart are they?') },
  { id: 'statistik', title: t('Statistik', 'Statistics'), description: t('Deine Ergebnisse bleiben in diesem Browser.', 'Your results stay in this browser.') },
  { id: 'erfolge', title: t('Erfolge', 'Achievements'), description: t('Entdecke deine Abzeichen und die nächsten Ziele.', 'Explore your badges and the next achievements.') },
  { id: 'meisterschaft', title: t('Meisterschaft', 'Mastery'), description: t('Dein Fortschritt nach musikalischer Fähigkeit.', 'Your progress by musical skill.') },
  { id: 'ziele', title: t('Trainingsziele', 'Practice goals'), description: t('Plane, was du heute oder diese Woche üben möchtest.', 'Choose what you want to practise today or this week.') },
];

const heading = document.querySelector<HTMLHeadingElement>('#bereich')!;
const description = document.querySelector<HTMLParagraphElement>('#beschreibung')!;
const links = document.querySelectorAll<HTMLAnchorElement>('nav a');

let area = areas[0];

const rewardOverview = document.querySelector<HTMLElement>('#reward-overview')!;
const rewardSection = document.querySelector<HTMLElement>('#reward-view')!;
let rewardRevision = 0;

function refreshRewardArea(): void {
  const overview = area.id === 'notennamen' && !document.querySelector<HTMLElement>('#round-setup')!.hidden;
  const feature = ['erfolge', 'meisterschaft', 'ziele'].includes(area.id);
  if (!overview) rewardOverview.hidden = true;
  if (!feature) rewardSection.hidden = true;
  const revision = ++rewardRevision;
  if (!overview && !feature) return;
  void import('./reward-ui').then(({ showRewardArea }) => {
    if (revision === rewardRevision) return showRewardArea(area.id, overview);
  });
}
document.addEventListener('rewards-changed', refreshRewardArea);
let rewardDay = calendarDate(Date.now());
function refreshRewardDate(): void {
  const today = calendarDate(Date.now());
  if (today === rewardDay) return;
  rewardDay = today;
  refreshRewardArea();
}
window.addEventListener('focus', refreshRewardDate);
window.setInterval(refreshRewardDate, 60000);

function renderArea(moveFocus: boolean): void {
  languageLink();
  if (location.hash !== '#inhalt') area = areas.find(({ id }) => location.hash === '#' + id) ?? areas[0];
  else if (moveFocus) return;
  const blocked = showTrainer(area.id === 'notennamen' ? 'notes' : area.id === 'visuelle-intervalle' ? 'intervals' : area.id === 'gehoerintervalle' ? 'ear' : undefined);
  showStatistics(area.id === 'statistik');
  refreshRewardArea();
  heading.textContent = area.title;
  description.textContent = blocked ? t('Im anderen Trainingsbereich läuft noch eine Runde.', 'A round is still in progress in another training mode.') : area.description;
  for (const link of links) {
    if (link.hash === '#' + area.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (moveFocus) heading.focus();
}

renderArea(false);
document.addEventListener('training-state-changed', () => renderArea(false));
window.addEventListener('hashchange', () => renderArea(true));
for (const link of links) {
  link.addEventListener('click', () => {
    if (link.hash === location.hash) heading.focus();
  });
}

const theme = document.querySelector<HTMLSelectElement>('#theme')!;
const storageStatus = document.querySelector<HTMLElement>('#storage-status')!;
const database = getDatabase();
let themeChanged = false;

database.then(readTheme).then((saved) => {
  if (themeChanged) return;
  theme.value = saved;
  document.documentElement.dataset.theme = saved;
}).catch(() => {
  storageStatus.textContent = t('Lokale Einstellungen sind in diesem Browser derzeit nicht verfügbar.', 'Local settings are currently unavailable in this browser.');
});

theme.addEventListener('change', async () => {
  const value = theme.value;
  if (!isTheme(value)) return;
  themeChanged = true;
  document.documentElement.dataset.theme = value;
  try {
    await writeTheme(await getDatabase(), value);
    storageStatus.textContent = '';
  } catch {
    storageStatus.textContent = t('Die Darstellung konnte nicht dauerhaft gespeichert werden.', 'Your appearance preference could not be saved.');
  }
});

setupPwa(document.querySelector<HTMLElement>('#offline-status')!);
