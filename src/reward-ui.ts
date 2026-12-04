import { queueExercise, type Exercise } from './reward-navigation';
import { language, t } from './language';
import { keys } from './music';
import { answerLabel, clefLabel, keyLabel } from './music-labels';
import { getDatabase, idb, transaction } from './storage';
import { beforeUpdate } from './round-lock';
import { calendarDate, emptyRewards, goalProgress, goalTypes, levelFor, weekDates, xp, achievements,
  type Earnings, type GoalType, type Period, type RewardSettings, type RewardState, type XpReason } from './reward-engine';
import { rewardSnapshot, rewardStore, resetRewards, writeRewardSettings } from './reward-repository';
import { mastery, masteryConfig, type Skill } from './mastery';
import type { Attempt } from './statistics';

const overview = document.querySelector<HTMLElement>('#reward-overview')!;
const view = document.querySelector<HTMLElement>('#reward-view')!;
const roundPanel = document.querySelector<HTMLElement>('#round-rewards')!;
const locale = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: 'medium' });
const featureAreas = ['erfolge', 'meisterschaft', 'ziele'];
let generation = 0;
let badgeFilter = '';
let unlockFilter = '';
let masteryFilter = 'key';
let currentArea = '';
let showOverview = false;

export async function rewardData(includeAttempts = false) {
  const database = await getDatabase();
  return transaction(database, [rewardStore, 'settings', ...(includeAttempts ? ['attempts'] : [])], 'readonly', async tx => {
    const [snapshot, attempts] = await Promise.all([
      rewardSnapshot(tx), includeAttempts ? idb(tx.objectStore('attempts').getAll()) as Promise<Attempt[]> : [],
    ]);
    return { ...snapshot, attempts };
  });
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag);
  result.textContent = text;
  if (className) result.className = className;
  return result;
}

function progress(value: number, max: number, label: string): HTMLProgressElement {
  const meter = element('progress');
  meter.max = max;
  meter.value = value;
  meter.setAttribute('aria-label', label);
  return meter;
}

function levelCard(state: RewardState): HTMLElement {
  const level = levelFor(state.total);
  const title = t(level.title[1], level.title[2]);
  const card = element('section', '', 'reward-level');
  const label = `Level ${level.level} · ${title}`;
  card.append(element('h2', label), element('p', `${locale.format(state.total)} XP · ${locale.format(level.remaining)} ${t('XP bis zum nächsten Level', 'XP to the next level')}`),
    progress(level.points, level.next, label));
  return card;
}

const modes = {
  notes: ['Notennamen', 'Note names', 'notennamen'],
  intervals: ['Visuelle Intervalle', 'Visual intervals', 'visuelle-intervalle'],
  ear: ['Gehörintervalle', 'Ear training', 'gehoerintervalle'],
} as const;

function exerciseLink(selection: Exercise, label: string): HTMLAnchorElement {
  const link = element('a', label, 'exercise-link');
  link.href = '#' + modes[selection.mode][2];
  link.addEventListener('click', () => {
    queueExercise(selection);
    if (location.hash === link.hash) document.dispatchEvent(new Event('training-state-changed'));
  });
  return link;
}

function skillExercise(skill: Skill): Exercise {
  return {
    mode: skill.mode, key: skill.key, clef: skill.clef,
    number: skill.type === 'number' && skill.mode === 'intervals' ? Number(skill.name) : undefined,
    quality: skill.type === 'quality' && skill.mode === 'intervals' ? skill.name : undefined,
    adaptive: skill.type === 'note' || skill.mode === 'ear' && (skill.type === 'number' || skill.type === 'quality'),
  };
}

function skillLabel(skill: Skill): string {
  const mode = modes[skill.mode];
  if (skill.type === 'clef') return clefLabel(skill.clef!);
  if (skill.type === 'key' || skill.type === 'key-clef') {
    const label = keyLabel(keys.find(key => key.id === skill.key)!);
    return skill.clef ? label + ' · ' + clefLabel(skill.clef) : label;
  }
  if (skill.type === 'note') return answerLabel(skill.name, true);
  if (skill.type === 'number') return t('Intervall Nr. ', 'Interval no. ') + skill.name + ' · ' + t(mode[0], mode[1]);
  if (skill.type === 'quality') {
    const english: Record<string, string> = { rein: 'Perfect', klein: 'Minor', groß: 'Major', vermindert: 'Diminished', übermäßig: 'Augmented', Tritonus: 'Tritone' };
    return t(skill.name, english[skill.name]) + ' · ' + t(mode[0], mode[1]);
  }
  return t(mode[0], mode[1]);
}

const goalLabels: Record<GoalType, [string, string]> = {
  answers: ['Beantwortete Aufgaben', 'Answered questions'], correct: ['Richtige Antworten', 'Correct answers'],
  rounds: ['Abgeschlossene Runden', 'Completed rounds'], minutes: ['Aktive Minuten', 'Active minutes'],
  keys: ['Aufgaben in Tonarten', 'Questions in keys'], clefs: ['Aufgaben mit Notenschlüssel', 'Questions in clefs'],
  intervals: ['Visuelle Intervalle', 'Visual intervals'], ear: ['Gehörübungen', 'Ear exercises'],
  weakness: ['Aufgaben zu Schwachstellen', 'Questions on weak areas'], days: ['Trainingstage', 'Practice days'],
};

function datesFor(period: Period, now: number, settings: RewardSettings): string[] {
  const day = calendarDate(now);
  return period === 'week' ? weekDates(day, settings.sunday) : [day];
}

function goalTitle(period: Period): string {
  return period === 'day' ? t('Tagesziel', 'Daily goal') : t('Wochenziel', 'Weekly goal');
}

function goalCard(state: RewardState, settings: RewardSettings, period: Period, now: number): HTMLElement {
  const goal = settings[period];
  const card = element('section', '', 'reward-card');
  card.append(element('h2', goalTitle(period)));
  if (!goal) {
    const link = element('a', t('Ziel einrichten', 'Set a goal'));
    link.href = '#ziele';
    card.append(link);
    return card;
  }
  const dates = datesFor(period, now, settings);
  const value = goalProgress(state, goal, dates);
  const awarded = dates[0] < state.paidBefore || dates.some(date => state.paid[period + ':' + date]);
  const label = t(...goalLabels[goal.type]);
  card.append(element('p', `${label} · ${locale.format(value)} / ${goal.target}`),
    progress(value, goal.target, label),
    element('p', value >= goal.target ? t('Ziel erreicht', 'Goal reached')
      : t(`Noch ${locale.format(goal.target - value)} · ${awarded ? 0 : xp[period]} XP erreichbar`, `${locale.format(goal.target - value)} to go · ${awarded ? 0 : xp[period]} XP available`)));
  if (period === 'week') {
    const days = element('ul', '', 'goal-days');
    const weekday = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' });
    for (const date of dates) {
      const active = Boolean(state.activity[date]?.answers);
      const item = element('li', weekday.format(new Date(date + 'T12:00Z')));
      item.dataset.active = String(active);
      item.title = active ? t('Trainiert', 'Practised') : t('Frei', 'Free day');
      days.append(item);
    }
    card.append(days);
  }
  const mode = goal.type === 'ear' ? 'ear' : goal.type === 'intervals' ? 'intervals' : 'notes';
  card.append(exerciseLink({
    mode, key: goal.type === 'keys' ? goal.focus : undefined, clef: goal.type === 'clefs' ? goal.focus : undefined,
    adaptive: goal.type === 'weakness',
  }, t('Passende Übung', 'Practise now')));
  return card;
}

function addOption(select: HTMLSelectElement, value: string, label: string): void {
  select.add(new Option(label, value));
}

function goalForm(state: RewardState, settings: RewardSettings, period: Period): HTMLFormElement {
  const form = element('form', '', 'reward-form');
  const type = element('select');
  const target = element('input');
  const focus = element('select');
  const focusLabel = element('label', t('Schwerpunkt', 'Focus'));
  const current = settings[period];
  addOption(type, '', t('Kein Ziel', 'No goal'));
  for (const kind of goalTypes) if (period === 'week' || kind !== 'days') addOption(type, kind, t(...goalLabels[kind]));
  type.value = current?.type ?? '';
  target.type = 'number';
  target.min = '1';
  target.max = '10000';
  target.required = true;
  const past = Object.values(state.activity).map(day => day.answers).filter(answers => answers > 0).sort((a, b) => a - b);
  const daily = Math.max(3, Math.min(50, past[Math.floor(past.length / 2)] ?? 10));
  target.value = String(current?.target ?? daily * (period === 'day' ? 1 : 3));
  const refresh = () => {
    focus.replaceChildren();
    focusLabel.hidden = type.value !== 'keys' && type.value !== 'clefs';
    target.disabled = !type.value;
    target.max = type.value === 'days' ? '7' : '10000';
    if (type.value === 'days' && target.valueAsNumber > 7) target.value = '3';
    addOption(focus, '', t('Alle', 'Any'));
    if (type.value === 'keys') for (const key of keys) addOption(focus, key.id, keyLabel(key));
    if (type.value === 'clefs') for (const clef of ['treble', 'bass'] as const) addOption(focus, clef, clefLabel(clef));
  };
  refresh();
  focus.value = current?.focus ?? '';
  type.addEventListener('change', refresh);
  const submit = element('button', t('Ziel speichern', 'Save goal'));
  const typeLabel = element('label', goalTitle(period));
  type.setAttribute('aria-label', goalTitle(period));
  focus.setAttribute('aria-label', t('Schwerpunkt', 'Focus'));
  const targetLabel = element('label', t('Zielwert', 'Target'));
  typeLabel.append(type);
  targetLabel.append(target);
  focusLabel.append(focus);
  form.append(typeLabel, targetLabel, focusLabel, submit);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const goal = type.value ? { type: type.value as GoalType, target: target.valueAsNumber, focus: focus.value || undefined } : null;
    void changeSettings({ [period]: goal }, submit);
  });
  return form;
}

async function changeSettings(patch: Partial<RewardSettings>, button: HTMLButtonElement): Promise<void> {
  const status = view.querySelector<HTMLElement>('.reward-status');
  try {
    button.disabled = true;
    await writeRewardSettings(await getDatabase(), patch);
    rewardsChanged();
  } catch {
    if (status) status.textContent = t('Die Einstellung konnte nicht gespeichert werden.', 'The setting could not be saved.');
  } finally {
    button.disabled = false;
  }
}

function settingsCard(settings: RewardSettings): HTMLElement {
  const panel = element('section', '', 'reward-card');
  const form = element('form', '', 'reward-form');
  const fields = [
    ['enabled', t('Belohnungen anzeigen und sammeln', 'Show and earn rewards')],
    ['motion', t('Belohnungsanimationen anzeigen', 'Show reward animations')],
    ['audio', t('Musikalischen Belohnungston abspielen', 'Play musical reward sounds')],
    ['sunday', t('Woche beginnt am Sonntag', 'Week starts on Sunday')],
  ] as const;
  const inputs = fields.map(([field, label]) => {
    const row = element('label');
    const input = element('input');
    input.type = 'checkbox';
    input.checked = settings[field];
    row.append(input, ' ', label);
    form.append(row);
    return [field, input] as const;
  });
  const button = element('button', t('Einstellungen speichern', 'Save preferences'));
  const reset = element('button', t('Belohnungen zurücksetzen …', 'Reset rewards …'));
  reset.type = 'button';
  reset.addEventListener('click', async () => {
    if (!window.confirm(t('XP, Level, Erfolge und bisherigen Zielfortschritt löschen? Lernstatistik und Einstellungen bleiben erhalten.',
      'Delete XP, levels, achievements and goal progress? Learning statistics and settings will be kept.'))) return;
    try {
      const run = async () => resetRewards(await getDatabase());
      if (navigator.locks ? !await beforeUpdate(run) : (await run(), false)) {
        throw new Error(t('Beende zuerst alle laufenden Runden.', 'Finish all active rounds first.'));
      }
      rewardsChanged();
    } catch (error) {
      const status = view.querySelector<HTMLElement>('.reward-status');
      if (status) status.textContent = error instanceof Error ? error.message : String(error);
    }
  });
  form.append(button, reset);
  form.addEventListener('submit', event => {
    event.preventDefault();
    void changeSettings(Object.fromEntries(inputs.map(([field, input]) => [field, input.checked])), button);
  });
  const status = element('p', '', 'reward-status');
  status.role = 'status';
  panel.append(element('h2', t('Belohnungseinstellungen', 'Reward preferences')), form, status);
  return panel;
}

const categories: Record<string, [string, string]> = {
  start: ['Einstieg', 'Getting started'], rounds: ['Runden', 'Rounds'], practice: ['Ausdauer', 'Endurance'],
  perfect: ['Fehlerfreie Runden', 'Perfect rounds'], streak: ['Genauigkeit', 'Accuracy'], speed: ['Antwortzeit', 'Response time'],
  treble: ['Violinschlüssel', 'Treble clef'], bass: ['Bassschlüssel', 'Bass clef'], key: ['Tonarten', 'Keys'],
  interval: ['Intervalle', 'Intervals'], ear: ['Gehörbildung', 'Ear training'], variety: ['Vielseitigkeit', 'Variety'],
  days: ['Regelmäßigkeit', 'Practice days'], growth: ['Lernfortschritt', 'Improvement'], level: ['Level', 'Levels'],
  mastery: ['Meisterschaft', 'Mastery'],
};

function badgeIcon(badge: typeof achievements[number]): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('badge-icon');
  const index = achievements.indexOf(badge);
  svg.style.setProperty('--badge-color', `hsl(${(index * 47 + 172) % 360} 56% 42%)`);
  const background = document.createElementNS(ns, 'path');
  const shapes = ['M32 2 60 18 60 46 32 62 4 46 4 18Z', 'M32 2 61 32 32 62 3 32Z',
    'M8 6H56V40Q56 53 32 62Q8 53 8 40Z', 'M32 2A30 30 0 1 1 32 62A30 30 0 1 1 32 2Z'];
  background.setAttribute('d', shapes[index % shapes.length]);
  const text = document.createElementNS(ns, 'text');
  text.setAttribute('x', '32');
  text.setAttribute('y', '42');
  text.textContent = badge.symbol;
  svg.append(background, text);
  return svg;
}

function showBadges(state: RewardState): void {
  const earned = achievements.filter(badge => Object.hasOwn(state.badges, badge.id));
  const description = t(`${earned.length} von ${achievements.length} freigeschaltet`, `${earned.length} of ${achievements.length} unlocked`);
  view.append(element('p', description), progress(earned.length, achievements.length, description));
  const next = achievements.filter(badge => !earned.includes(badge))
    .sort((a, b) => b.value(state) / b.target - a.value(state) / a.target).slice(0, 3);
  if (next.length) {
    view.append(element('h2', t('Als Nächstes erreichbar', 'Within reach')));
    const list = element('ul');
    for (const badge of next) list.append(element('li', `${t(badge.de, badge.en)} · ${badge.value(state)} / ${badge.target}`));
    view.append(list);
  }
  const filters = element('div', '', 'reward-form');
  const category = element('select');
  const status = element('select');
  addOption(category, '', t('Alle Kategorien', 'All categories'));
  for (const [id, label] of Object.entries(categories)) addOption(category, id, t(...label));
  addOption(status, '', t('Alle Erfolge', 'All achievements'));
  addOption(status, 'earned', t('Freigeschaltet', 'Unlocked'));
  addOption(status, 'locked', t('Noch offen', 'Locked'));
  category.setAttribute('aria-label', t('Kategorie', 'Category'));
  status.setAttribute('aria-label', t('Freischaltstatus', 'Unlock status'));
  category.value = badgeFilter;
  status.value = unlockFilter;
  const grid = element('div', '', 'badge-grid');
  function fill(): void {
    badgeFilter = category.value;
    unlockFilter = status.value;
    grid.replaceChildren();
    for (const badge of achievements) {
      const unlocked = earned.includes(badge);
      if (badgeFilter && badge.category !== badgeFilter || unlockFilter && (unlockFilter === 'earned') !== unlocked) continue;
      const title = t(badge.de, badge.en);
      const details = element('details', '', 'reward-card badge');
      details.dataset.unlocked = String(unlocked);
      const summary = element('summary');
      summary.append(badgeIcon(badge), element('span', title));
      details.append(summary, element('p', t(...categories[badge.category])),
        progress(badge.value(state), badge.target, title),
        element('p', unlocked ? t('Freigeschaltet am ', 'Unlocked on ') + dateFormat.format(state.badges[badge.id])
          : `${Math.min(badge.value(state), badge.target)} / ${badge.target}`));
      grid.append(details);
    }
    if (!grid.children.length) grid.append(element('p', t('Keine Erfolge für diese Auswahl.', 'No achievements match these filters.')));
  }
  category.addEventListener('change', fill);
  status.addEventListener('change', fill);
  filters.append(category, status);
  view.append(filters, grid);
  fill();
}

type MasteryResult = ReturnType<typeof mastery>[number];
function masteryStage(score: number): string {
  const stages = [t('Grundlagen', 'Foundations'), t('In Entwicklung', 'Developing'), t('Fortgeschritten', 'Advanced'),
    t('Sicher', 'Confident'), t('Gemeistert', 'Mastered')];
  return score === 0 ? t('Noch nicht trainiert', 'Not yet practised')
    : stages[masteryConfig.thresholds.filter(value => score >= value).length];
}

function showMastery(attempts: Attempt[]): void {
  const results = mastery(attempts);
  const strengths = results.filter(skill => skill.score >= 75).sort((a, b) => b.score - a.score).slice(0, 3);
  const recommendation = recommendedSkill(results);
  if (strengths.length) view.append(element('p', t('Deine Stärken', 'Your strengths') + ' · ' + strengths.map(skillLabel).join(', ')));
  const select = element('select');
  select.setAttribute('aria-label', t('Fähigkeitsbereich', 'Skill group'));
  const labels = [['key', 'Tonarten', 'Keys'], ['clef', 'Notenschlüssel', 'Clefs'], ['key-clef', 'Tonarten je Schlüssel', 'Keys by clef'],
    ['note', 'Notennamen', 'Note names'], ['mode', 'Trainingsmodi', 'Training modes'], ['number', 'Intervallgrößen', 'Interval sizes'],
    ['quality', 'Intervallqualitäten', 'Interval qualities']];
  for (const [type, de, en] of labels) addOption(select, type, t(de, en));
  select.value = masteryFilter;
  const grid = element('div', '', 'badge-grid');
  function fill(): void {
    masteryFilter = select.value;
    grid.replaceChildren();
    for (const skill of results.filter(result => result.type === masteryFilter)) {
      const name = skillLabel(skill);
      const card = element('section', '', 'reward-card mastery-card');
      const ring = element('span', skill.score + '%', 'mastery-ring');
      ring.style.setProperty('--score', skill.score + '%');
      card.append(element('h2', name), ring, element('p', masteryStage(skill.score)),
        progress(skill.score, 100, name), element('p', t(`${skill.count} Aufgaben`, `${skill.count} questions`)),
        exerciseLink(skillExercise(skill), t('Übung einstellen', 'Set up practice')));
      grid.append(card);
    }
  }
  select.addEventListener('change', fill);
  view.append(exerciseLink(skillExercise(recommendation), t('Empfohlen · ', 'Suggested · ') + skillLabel(recommendation)), select, grid);
  fill();
}

function recommendedSkill(results: MasteryResult[]): MasteryResult {
  return results.filter(skill => skill.count >= 5 && skill.score < 90 && ['key', 'clef', 'mode'].includes(skill.type))
    .sort((a, b) => a.score - b.score || b.count - a.count)[0] ??
    results.find(skill => skill.type === 'key' && skill.key === 'C')!;
}

export function rewardsChanged(): void {
  void showRewardArea(currentArea, showOverview);
}
export async function showRewardArea(area: string, canShowOverview: boolean): Promise<void> {
  currentArea = area;
  showOverview = canShowOverview;
  const revision = ++generation;
  const feature = featureAreas.includes(area);
  view.hidden = !feature;
  overview.hidden = !canShowOverview;
  if (feature) view.replaceChildren();
  if (!feature && !canShowOverview) return;
  try {
    const { state, settings, attempts } = await rewardData(area === 'meisterschaft' || canShowOverview);
    if (generation !== revision) return;
    if (area === 'erfolge') showBadges(state);
    if (area === 'meisterschaft') showMastery(attempts);
    if (area === 'ziele') {
      for (const period of ['day', 'week'] as const) view.append(goalCard(state, settings, period, Date.now()), goalForm(state, settings, period));
      view.append(settingsCard(settings));
    }
    if (canShowOverview) {
      overview.replaceChildren();
      overview.hidden = !settings.enabled;
      if (!settings.enabled) return;
      const options = element('div', '', 'reward-grid');
      options.append(goalCard(state, settings, 'day', Date.now()), goalCard(state, settings, 'week', Date.now()));
      overview.append(levelCard(state), options);
      const recent = achievements.filter(badge => Object.hasOwn(state.badges, badge.id))
        .sort((a, b) => state.badges[b.id] - state.badges[a.id])[0];
      if (recent) overview.append(element('p', t('Zuletzt erreicht · ', 'Recently earned · ') + t(recent.de, recent.en)));
      const recommendation = recommendedSkill(mastery(attempts));
      overview.append(exerciseLink(skillExercise(recommendation), t('Empfohlen · ', 'Suggested · ') + skillLabel(recommendation)));
    }
  } catch {
    if (generation !== revision) return;
    (feature ? view : overview).replaceChildren(element('p', t('Dein Fortschritt ist gerade nicht verfügbar.', 'Your progress is temporarily unavailable.')));
  }
}

const reasons: Record<XpReason, [string, string]> = {
  answer: ['Antworten', 'Answers'], correct: ['Richtige Antworten', 'Correct answers'], round: ['Rundenabschluss', 'Round completion'],
  best: ['Persönliche Bestleistung', 'Personal best'], day: ['Tagesziel', 'Daily goal'], week: ['Wochenziel', 'Weekly goal'],
  improvement: ['Schwachstelle überwunden', 'Weakness overcome'],
};

export function showRoundRewards(state: RewardState, settings: RewardSettings, start: RewardState, earnings: Earnings,
  attempts: Attempt[], roundId: string): void {
  if (!settings.enabled) return;
  roundPanel.dataset.motion = String(settings.motion);
  const gained = Object.values(earnings).reduce((sum, amount) => sum + amount, 0);
  roundPanel.replaceChildren(element('h3', t(`In dieser Runde +${gained} XP`, `+${gained} XP this round`)));
  const breakdown = element('ul');
  for (const reason of Object.keys(earnings) as XpReason[]) breakdown.append(element('li', `${t(...reasons[reason])} · +${earnings[reason]} XP`));
  if (breakdown.children.length) roundPanel.append(breakdown);
  const levelUp = levelFor(state.total).level > levelFor(start.total).level;
  if (levelUp) {
    roundPanel.append(element('p', t('Du bist ein Level aufgestiegen!', 'You levelled up!'), 'reward-celebration'));
  }
  roundPanel.append(levelCard(state));
  const unlocked = achievements.filter(badge => Object.hasOwn(state.badges, badge.id) && !Object.hasOwn(start.badges, badge.id));
  for (const badge of unlocked) {
    const message = element('p', '', 'badge-unlocked reward-celebration');
    message.append(badgeIcon(badge), t('Neuer Erfolg · ', 'New achievement · ') + t(badge.de, badge.en));
    roundPanel.append(message);
  }
  if (settings.motion && (levelUp || unlocked.some(badge => ['mastery', 'level'].includes(badge.category)))) {
    const celebration = element('div', '', 'reward-confetti');
    celebration.setAttribute('aria-hidden', 'true');
    for (let index = 0; index < 14; index++) {
      const piece = element('i');
      piece.style.setProperty('--x', index * 7 + '%');
      piece.style.setProperty('--turn', index * 67 + 'deg');
      piece.style.setProperty('--delay', index * 21 + 'ms');
      celebration.append(piece);
    }
    roundPanel.append(celebration);
  }
  const activeGoals = element('div', '', 'reward-grid');
  for (const period of ['day', 'week'] as const) if (settings[period]) activeGoals.append(goalCard(state, settings, period, Date.now()));
  if (activeGoals.children.length) roundPanel.append(activeGoals);
  const updated = mastery(attempts);
  const previous = mastery(attempts.filter(attempt => attempt.roundId !== roundId));
  const changes = updated.map((skill, index) => ({ skill, delta: skill.score - previous[index].score }))
    .filter(change => change.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 3);
  for (const { skill, delta } of changes) roundPanel.append(element('p', `${skillLabel(skill)} · +${delta} ${t('Prozentpunkte Meisterschaft', 'mastery percentage points')}`));
  const next = recommendedSkill(updated);
  roundPanel.append(exerciseLink(skillExercise(next), t('Nächste Übung · ', 'Next practice · ') + skillLabel(next)));
}

export function rewardSound(): void {
  try {
    const audio = new AudioContext();
    for (const [index, frequency] of [523.25, 659.25, 783.99].entries()) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime + 0.075 * index;
      gain.gain.setValueAtTime(0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      oscillator.frequency.value = frequency;
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.18);
      if (index === 2) oscillator.onended = () => { void audio.close(); };
    }
  } catch { /* Audio is optional. */ }
}

export const initialRewardState = emptyRewards;
