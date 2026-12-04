import { generateQuestion, keys, quickKeys, type Clef, type Key, type Question } from './music';
import type * as Notation from './notation';
import { language, t } from './language';
import { answerLabel, keyLabel } from './music-labels';
import { questionCounts, Round, timeLimits } from './round';
import { holdRound } from './round-lock';
import { generateIntervalQuestion, UnavailableInterval, type IntervalFilter, type Quality, type Direction, type IntervalMode, type IntervalQuestion } from './intervals';

import { generateEarQuestion, type EarQuestion } from './ear';
import { playPiano, stopPiano } from './piano';

import { defaultRewardSettings, emptyRewards, type Earnings } from './reward-engine';
import { roundFeedback } from './feedback';
import { takeExercise, rewardsChanged } from './reward-navigation';
import { readRewards } from './reward-repository';
import { getDatabase, idb, transaction } from './storage';
import { createRoundId, localDate, readAdaptiveProfiles, recordAttempt, recordRound, sessionId, type RoundRecord, type TrainingMode } from './statistics';
import { counterConfigured, refreshCounter } from './round-counter';
import { statisticsChanged } from './statistics-ui';
import { advanceProfile, chooseAdaptiveQuestion, type AdaptiveProfile } from './adaptive';

const trainer = document.querySelector<HTMLElement>('#training-round')!;
const clefSettings = document.querySelector<HTMLElement>('#clef-settings')!;
const keySettings = document.querySelector<HTMLElement>('#key-settings')!;
const audioCredits = document.querySelector<HTMLElement>('#audio-credits')!;
const earPlayback = document.querySelector<HTMLElement>('#ear-playback')!;
const playInterval = document.querySelector<HTMLButtonElement>('#play-interval')!;
const audioStatus = document.querySelector<HTMLElement>('#audio-status')!;
const intervalSettings = document.querySelector<HTMLElement>('#interval-settings')!;
const intervalMode = document.querySelector<HTMLSelectElement>('#interval-mode')!;
const intervalDirection = document.querySelector<HTMLSelectElement>('#interval-direction')!;
const earKeySettings = document.querySelector<HTMLElement>('#ear-key-settings')!;
const earKeyed = document.querySelector<HTMLInputElement>('#ear-keyed')!;
const filterSettings = document.querySelector<HTMLElement>('#interval-filter')!;
const intervalNumber = document.querySelector<HTMLSelectElement>('#interval-number')!;
const intervalQuality = document.querySelector<HTMLSelectElement>('#interval-quality')!;
const retryButton = document.querySelector<HTMLButtonElement>('#retry-round')!;
const rewardAnswer = document.querySelector<HTMLElement>('#reward-answer')!;
const roundRewards = document.querySelector<HTMLElement>('#round-rewards')!;
const encouragement = document.querySelector<HTMLElement>('#round-encouragement')!;
for (let number = 1; number <= 8; number++) intervalNumber.add(new Option(String(number)));
for (const [quality, text] of [
  ['rein', t('Rein', 'Perfect')], ['klein', t('Klein', 'Minor')], ['groß', t('Groß', 'Major')],
  ['vermindert', t('Vermindert', 'Diminished')], ['übermäßig', t('Übermäßig', 'Augmented')],
]) intervalQuality.add(new Option(text, quality));

const setup = document.querySelector<HTMLFormElement>('#round-setup')!;
const adaptiveTraining = document.querySelector<HTMLInputElement>('#adaptive-training')!;
const options = document.querySelector<HTMLDetailsElement>('#round-options')!;
const plan = document.querySelector<HTMLElement>('#round-plan')!;
const manualNext = document.querySelector<HTMLInputElement>('#manual-next')!;
const nextQuestion = document.querySelector<HTMLButtonElement>('#next-question')!;
const progress = document.querySelector<HTMLProgressElement>('#round-progress')!;
const start = document.querySelector<HTMLButtonElement>('#start-round')!;
const groups = document.querySelector<HTMLElement>('#key-groups')!;
const clefs = document.querySelector<HTMLSelectElement>('#clefs')!;
const count = document.querySelector<HTMLSelectElement>('#question-count')!;
const limit = document.querySelector<HTMLSelectElement>('#time-limit')!;
const customCount = document.querySelector<HTMLInputElement>('#custom-count')!;
const customLimit = document.querySelector<HTMLInputElement>('#custom-limit')!;
const play = document.querySelector<HTMLElement>('#round-play')!;
const heading = document.querySelector<HTMLElement>('#question-heading')!;
const countdown = document.querySelector<HTMLElement>('#countdown')!;
const notation = document.querySelector<HTMLDivElement>('#notation')!;
const answers = document.querySelector<HTMLElement>('#answers')!;
const feedback = document.querySelector<HTMLElement>('#feedback')!;
const result = document.querySelector<HTMLElement>('#round-result')!;
const values = document.querySelector<HTMLElement>('#result-values')!;
const status = document.querySelector<HTMLElement>('#round-status')!;

const keyInputs = new Map<string, HTMLInputElement>();
for (const mode of ['major', 'minor']) {
  const fieldset = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = mode === 'major' ? t('Dur', 'Major') : t('Moll', 'Minor');
  fieldset.append(legend);
  for (const key of keys.filter((key) => key.mode === mode)) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = key.id === 'C';
    keyInputs.set(key.id, input);
    label.append(input, keyLabel(key));
    fieldset.append(label);
  }
  groups.append(fieldset);
}

for (const button of setup.querySelectorAll<HTMLButtonElement>('[data-keys]')) {
  button.addEventListener('click', () => {
    const choice = button.dataset.keys;
    if (choice !== 'major' && choice !== 'minor' && choice !== 'simple' && choice !== 'all') return;
    const selected = new Set(quickKeys(choice).map(({ id }) => id));
    for (const [id, input] of keyInputs) input.checked = selected.has(id);
    status.textContent = t(`${selected.size} Tonarten ausgewählt.`, `${selected.size} keys selected.`);
  });
}

count.append(...questionCounts.map((number) => new Option(String(number))), new Option(t('Eigene Anzahl', 'Custom count'), 'custom'));
limit.append(new Option(t('Ohne Zeitlimit', 'No time limit'), 'none'),
  ...timeLimits.map((number) => new Option(t(`${number} Sekunden`, `${number} seconds`), String(number))),
  new Option(t('Eigenes Zeitlimit', 'Custom time limit'), 'custom'));
function toggleCustom(select: HTMLSelectElement, input: HTMLInputElement): void {
  const visible = select.value === 'custom';
  input.disabled = !visible;
  input.closest('label')!.hidden = !visible;
}
count.addEventListener('change', () => toggleCustom(count, customCount));
limit.addEventListener('change', () => toggleCustom(limit, customLimit));

function updatePlan(): void {
  const total = count.value === 'custom' ? customCount.valueAsNumber : Number(count.value);
  const seconds = limit.value === 'custom' ? customLimit.valueAsNumber : Number(limit.value);
  const questions = Number.isFinite(total) ? t(`${total} Aufgaben`, `${total} questions`) : t('Eigene Aufgabenzahl', 'Custom question count');
  const time = limit.value === 'none' ? t('ohne Zeitlimit', 'no time limit')
    : Number.isFinite(seconds) ? t(`${seconds} s pro Aufgabe`, `${seconds} s per question`) : t('eigenes Zeitlimit', 'custom time limit');
  plan.textContent = `${questions} · ${time}`;
}
setup.addEventListener('input', updatePlan);
setup.addEventListener('invalid', (event) => {
  if (event.target instanceof HTMLElement && options.contains(event.target)) options.open = true;
}, true);
updatePlan();

let round: Round | undefined;
let roundId = '';
let completedAt = 0;
let saving: Promise<void> = Promise.resolve();
let saveFailed = false;
type TrainingQuestion = Question | IntervalQuestion | EarQuestion;
let question: TrainingQuestion;
let notationRenderer: typeof Notation | undefined;
let adaptiveProfiles: Map<string, AdaptiveProfile> | undefined;
let heard = false;
let displayedMode: TrainingMode | undefined;
let roundMode: TrainingMode | undefined;
let resultMode: TrainingMode | undefined;
let directions: Direction[] = [];
let intervalLevel: IntervalMode = 'number';
let selectedKeys: Key[] = [];
let selectedClefs: Clef[] = [];
let releaseRound: (() => void) | undefined;
let timer: number | undefined;
let feedbackTimer: number | undefined;
let manualAdvance = false;
let answerEndedAt: number | undefined;
let intervalFilter: IntervalFilter = {};
let difficulty: string | undefined;
const completionKey = 'notenlernen-last-completion';
type Completion = Pick<RoundRecord, 'id' | 'mode' | 'timestamp'> & {
  earnings: Earnings;
  initialTotal: number;
  initialBadges: Record<string, number>;
};
let missed: TrainingQuestion[] = [];
let retryRequest: TrainingQuestion[] | undefined;
let repeats: TrainingQuestion[] | undefined;
let roundEarnings: Earnings = {};
let startingRewards = emptyRewards();
let rewardSettings = defaultRewardSettings;
let streak = 0;
let activeMs = 0;
let lastActive = 0;
let activeWindow = false;

function trackActive(now: number): void {
  if (activeWindow && !document.hidden && !trainer.hidden) activeMs += Math.max(0, Math.min(30000, now - lastActive));
  lastActive = now;
}
document.addEventListener('visibilitychange', () => { lastActive = performance.now(); });
for (const event of ['pointerdown', 'keydown']) {
  play.addEventListener(event, () => trackActive(performance.now()), { passive: true });
}

function updateIntervalFilters(): void {
  earKeySettings.hidden = displayedMode !== 'ear';
  keySettings.hidden = displayedMode === 'ear' && !earKeyed.checked;
  filterSettings.hidden = displayedMode !== 'intervals' && (displayedMode !== 'ear' || !earKeyed.checked);
}
earKeyed.addEventListener('change', updateIntervalFilters);
const formatNumber = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
const seconds = (time: number | null) => time === null ? '–' : `${formatNumber.format(time / 1000)} s`;

export function showTrainer(mode: TrainingMode | undefined): boolean {
  displayedMode = mode;
  const blocked = Boolean(mode && roundMode && mode !== roundMode);
  const wasHidden = trainer.hidden;
  trainer.hidden = !mode || blocked;
  if (wasHidden !== trainer.hidden) lastActive = performance.now();
  intervalSettings.hidden = mode !== 'intervals' && mode !== 'ear';
  clefSettings.hidden = mode === 'ear';
  if (mode && !roundMode) {
    const selection = takeExercise(mode);
    if (selection) {
      resultMode = undefined;
      options.open = true;
      if (selection.key) for (const [id, input] of keyInputs) input.checked = id === selection.key;
      if (selection.clef) clefs.value = selection.clef;
      if (mode === 'intervals') {
        intervalNumber.value = String(selection.number ?? '');
        intervalQuality.value = selection.quality ?? '';
        if (selection.quality) intervalMode.value = 'quality';
      }
      adaptiveTraining.checked = Boolean(selection.adaptive);
      start.focus();
    }
  }
  updateIntervalFilters();
  audioCredits.hidden = mode !== 'ear';
  if (mode !== 'ear') stopPiano();
  play.hidden = !roundMode;
  result.hidden = !mode || resultMode !== mode || Boolean(roundMode);
  setup.hidden = Boolean(roundMode) || !result.hidden;
  return blocked;
}

function release(): void {
  stopPiano();
  window.clearInterval(timer);
  window.clearTimeout(feedbackTimer);
  answerEndedAt = undefined;
  activeWindow = false;
  round = undefined;
  roundMode = undefined;
  const unlock = releaseRound;
  releaseRound = undefined;
  if (unlock) void saving.finally(unlock);
}

function clearCompletion(): void {
  try { sessionStorage.removeItem(completionKey); } catch { /* Optional, tab-local result. */ }
}

function showSetup(): void {
  clearCompletion();
  resultMode = undefined;
  release();
  status.textContent = '';
  document.dispatchEvent(new Event('training-state-changed'));
  if (!trainer.hidden) start.focus();
}

function finish(endedAt: number): void {
  const summary = round!.summary(endedAt);
  const record = { id: roundId, mode: roundMode!, timestamp: Date.now(), duration: summary.duration, difficulty };
  completedAt = record.timestamp;
  const earned = roundEarnings;
  const startState = startingRewards;
  encouragement.textContent = roundFeedback(summary.rate, Number.parseInt(record.id.slice(0, 4), 16));
  const expectedCount = round!.attempts.length;
  saving = saving.then(async () => {
    if (await recordRound(await getDatabase(), record, expectedCount, counterConfigured, points => addEarnings(earned, points))) {
      statisticsChanged();
      void refreshCounter();
      if (record.id === roundId && resultMode === record.mode) {
        const receipt: Completion = {
          id: record.id, mode: record.mode, timestamp: record.timestamp,
          earnings: earned, initialTotal: startState.total, initialBadges: startState.badges,
        };
        try { sessionStorage.setItem(completionKey, JSON.stringify(receipt)); } catch { /* IndexedDB is authoritative. */ }
      }
      const { rewardData, rewardSound, showRoundRewards } = await import('./reward-ui');
      const { state, settings, attempts } = await rewardData(true);
      if (record.id === roundId && resultMode === record.mode) showRoundRewards(state, settings, startState, earned, attempts, record.id);
      if (record.mode !== 'ear' && displayedMode === record.mode && settings.enabled && settings.audio &&
          (earned.best || earned.day || earned.week)) rewardSound();
    }
  }).catch(() => reportSaveFailure(record.id));
  resultMode = roundMode;
  retryButton.hidden = missed.length === 0;
  renderSummary(summary);
  release();
  if (saveFailed) reportSaveFailure(record.id);
  document.dispatchEvent(new Event('training-state-changed'));
  if (!trainer.hidden && !result.hidden) document.querySelector<HTMLElement>('#result-heading')!.focus();
}

function renderSummary(summary: ReturnType<Round['summary']>): void {
  const entries = [
    [t('Richtig', 'Correct'), String(summary.correct)],
    [t('Falsch (inkl. Zeitüberschreitungen)', 'Incorrect (including timeouts)'), String(summary.wrong)],
    [t('Zeitüberschreitungen', 'Timeouts'), String(summary.timeout)],
    [t('Quote', 'Accuracy'), `${formatNumber.format(summary.rate * 100)} %`],
    [t('Schnellste richtige Antwort', 'Fastest correct answer'), seconds(summary.fastestCorrect)],
    [t('Langsamste Antwort', 'Slowest answer'), seconds(summary.slowest)],
    [t('Mittlere Antwortzeit', 'Average response time'), seconds(summary.average)],
    [t('Gesamtdauer', 'Total duration'), seconds(summary.duration)],
  ];
  values.replaceChildren();
  for (const [name, value] of entries) {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = name;
    detail.textContent = value;
    values.append(term, detail);
  }
}

async function restoreCompletion(): Promise<void> {
  try {
    const saved = sessionStorage.getItem(completionKey);
    if (!saved) return;
    const receipt = JSON.parse(saved) as Completion;
    const database = await getDatabase();
    const previous: RoundRecord | undefined = await transaction(database, ['roundSummaries'], 'readonly',
      tx => idb(tx.objectStore('roundSummaries').get(receipt.id)));
    if (!previous || previous.id !== receipt.id || previous.mode !== receipt.mode || roundId || roundMode) return;
    const { count, correct, timeout, fastestCorrect, slowest, responseTime } = previous.totals;
    const rate = correct / count;
    encouragement.textContent = roundFeedback(rate, Number.parseInt(receipt.id.slice(0, 4), 16));
    renderSummary({
      correct, wrong: count - correct, timeout, rate, fastestCorrect, slowest,
      average: timeout === count ? null : responseTime / (count - timeout), duration: previous.duration,
    });
    roundId = receipt.id;
    resultMode = receipt.mode;
    completedAt = previous.timestamp;
    retryButton.hidden = true;
    document.dispatchEvent(new Event('training-state-changed'));
    const { rewardData, showRoundRewards } = await import('./reward-ui');
    const { state, settings, attempts } = await rewardData(true);
    const before = { ...emptyRewards(), total: receipt.initialTotal, badges: receipt.initialBadges };
    if (roundId === receipt.id && resultMode === receipt.mode && state.since < previous.timestamp) {
      showRoundRewards(state, { ...settings, motion: false }, before, receipt.earnings, attempts, receipt.id);
    }
  } catch { clearCompletion(); }
}

void restoreCompletion();

function reportSaveFailure(id: string): void {
  if (id !== roundId) return;
  saveFailed = true;
  status.textContent = t('Ein Teil dieser Runde konnte nicht dauerhaft gespeichert werden.', 'Part of this round could not be saved.');
}

function questionCategory(current: TrainingQuestion): string {
  if ('note' in current) return current.correct;
  if ('notes' in current) return `Nr. ${current.interval.number}`;
  return `${Math.abs(current.pitches[1] - current.pitches[0])} Halbtöne`;
}

function addEarnings(total: Earnings, points: Earnings): void {
  for (const reason of Object.keys(points) as (keyof Earnings)[]) total[reason] = (total[reason] ?? 0) + points[reason]!;
}

function saveAnswer(attempt: Round['attempts'][number]): void {
  const id = roundId;
  const timestamp = Date.now();
  const note = 'note' in question ? question : undefined;
  const score = 'notes' in question ? question : undefined;
  const ear = 'pitches' in question ? question : undefined;
  const category = questionCategory(question);
  const earned = roundEarnings;
  const questionId = round!.attempts.length;
  const variant = note ? JSON.stringify(note.note) : score ? JSON.stringify(score.notes) : ear?.pitches.join(':');
  const entry = {
    id: `${id}:${round!.attempts.length}`, roundId: id, sessionId: sessionId(), mode: roundMode!,
    timestamp, localDate: localDate(timestamp),
    category, key: note?.key.label ?? score?.key.label ?? ear?.key?.label,
    variant, intervalNumber: score?.interval.number ?? ear?.intervalNumber,
    intervalQuality: score?.interval.quality ?? ear?.intervalQuality,
    activeMs: attempt.outcome === 'timeout' ? 0 : activeMs,
    clef: note?.clef ?? score?.clef, interval: note ? undefined : category, ...attempt,
  };
  if (adaptiveProfiles) adaptiveProfiles.set(category, advanceProfile(entry, adaptiveProfiles.get(category)));
  saving = saving.then(async () => {
    const points = await recordAttempt(await getDatabase(), entry);
    addEarnings(earned, points);
    if (roundId === id && answerEndedAt !== undefined && round?.attempts.length === questionId) {
      const flags = [];
      if (points.improvement) flags.push(t('Frühere Schwachstelle überwunden.', 'Previous weakness overcome.'));
      if (points.day) flags.push(t('Tagesziel erreicht.', 'Daily goal reached.'));
      if (points.week) flags.push(t('Wochenziel erreicht.', 'Weekly goal reached.'));
      if (flags.length) rewardAnswer.textContent += (rewardAnswer.textContent ? ' ' : '') + flags.join(' ');
    }
    statisticsChanged();
    if (trainer.hidden) rewardsChanged();
  }).catch(() => reportSaveFailure(id));
}

function submitAnswer(correct: boolean | null): void {
  const now = performance.now();
  const outcome = round?.answer(now, correct);
  if (!outcome) return;
  trackActive(now);
  activeWindow = false;
  saveAnswer(round!.attempts.at(-1)!);
  if (outcome === 'wrong') missed.push(question);
  streak = outcome === 'correct' ? streak + 1 : 0;
  if (rewardSettings.enabled && [3, 5, 10, 25].includes(streak)) {
    rewardAnswer.textContent = t(`${streak} richtige Antworten in Folge.`, `${streak} correct answers in a row.`);
  }
  stopPiano();
  playInterval.disabled = true;
  audioStatus.textContent = '';
  window.clearInterval(timer);
  for (const button of answers.querySelectorAll('button')) {
    button.setAttribute('aria-disabled', 'true');
    if (button.dataset.answer === question.correct) button.dataset.correct = 'true';
  }
  feedback.dataset.outcome = outcome;
  progress.value = round!.attempts.length;
  feedback.textContent = outcome === 'correct' ? t('Richtig.', 'Correct.')
    : `${outcome === 'timeout' ? t('Zeit abgelaufen.', 'Time is up.') : t('Falsch.', 'Incorrect.')} ${t('Richtig ist', 'Answer:')} ${answerLabel(question.correct, 'note' in question)}.`;
  answerEndedAt = now;
  if (manualAdvance) {
    nextQuestion.textContent = round!.complete ? t('Ergebnis zeigen', 'Show results') : t('Weiter', 'Next');
    nextQuestion.hidden = false;
    if (!trainer.hidden) nextQuestion.focus();
  } else {
    feedbackTimer = window.setTimeout(advanceQuestion, 1250);
  }
}

function advanceQuestion(): void {
  const endedAt = answerEndedAt;
  if (!round || endedAt === undefined) return;
  answerEndedAt = undefined;
  if (round.complete) finish(endedAt);
  else showQuestion();
}

nextQuestion.addEventListener('click', advanceQuestion);

function tick(): void {
  const remaining = round?.remaining(performance.now());
  if (remaining === null || remaining === undefined) return;
  const message = t(`Verbleibend: ${Math.ceil(remaining / 1000)} s`, `Time left: ${Math.ceil(remaining / 1000)} s`);
  if (countdown.textContent !== message) countdown.textContent = message;
  if (remaining === 0) submitAnswer(null);
}

function beginAnswerWindow(): void {
  if (!round) return;
  const now = performance.now();
  round.next(now);
  if (!activeWindow) lastActive = now;
  activeWindow = true;
  countdown.hidden = round.limitMs === null;
  if (!countdown.hidden) {
    tick();
    timer = window.setInterval(tick, 100);
  }
}

playInterval.addEventListener('click', async () => {
  if (!round || !('pitches' in question)) return;
  const current = question;
  playInterval.disabled = true;
  if (!activeWindow) lastActive = performance.now();
  activeWindow = true;
  audioStatus.textContent = t('Intervall wird abgespielt.', 'Playing the interval.');
  try {
    if (!await playPiano(current.pitches) || !round || question !== current) return;
    if (!heard) {
      heard = true;
      for (const button of answers.querySelectorAll('button')) button.disabled = false;
      beginAnswerWindow();
    }
    playInterval.textContent = t('Intervall wiederholen', 'Replay interval');
    audioStatus.textContent = t('Intervall abgespielt. Wähle eine Antwort.', 'Interval played. Choose an answer.');
  } catch {
    if (round && question === current) audioStatus.textContent = t('Die Töne konnten nicht abgespielt werden. Versuche es erneut.', 'The notes could not be played. Try again.');
  } finally {
    if (round && question === current && !feedback.textContent) {
      playInterval.disabled = false;
      if (trainer.hidden) audioStatus.textContent = '';
    }
  }
});

function showQuestion(): void {
  if (!round) return;
  const ear = roundMode === 'ear';
  const generate = () => ear ? generateEarQuestion(directions, intervalLevel, Math.random, selectedKeys, intervalFilter)
    : roundMode === 'intervals' ? generateIntervalQuestion(selectedKeys, selectedClefs, directions, intervalLevel, Math.random, intervalFilter)
    : generateQuestion(selectedKeys, selectedClefs);
  question = repeats?.[round.attempts.length] ?? (adaptiveProfiles ? chooseAdaptiveQuestion(generate, questionCategory, adaptiveProfiles) : generate());
  heading.textContent = t(`Aufgabe ${round.attempts.length + 1} von ${round.total}`, `Question ${round.attempts.length + 1} of ${round.total}`);
  feedback.textContent = '';
  rewardAnswer.textContent = '';
  activeMs = 0;
  activeWindow = false;
  delete feedback.dataset.outcome;
  nextQuestion.hidden = true;
  progress.max = round.total;
  progress.value = round.attempts.length;
  notation.hidden = ear;
  earPlayback.hidden = !ear;
  heard = false;
  if ('pitches' in question) {
    playInterval.textContent = t('Intervall abspielen', 'Play interval');
    playInterval.disabled = false;
    audioStatus.textContent = '';
    countdown.hidden = true;
  } else {
    notationRenderer!.drawQuestion(notation, question);
  }
  answers.replaceChildren();
  for (const option of question.options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = answerLabel(option, 'note' in question);
    button.dataset.answer = option;
    button.disabled = ear;
    button.addEventListener('click', () => submitAnswer(option === question.correct));
    answers.append(button);
  }
  if (!ear) beginAnswerWindow();
  if (!trainer.hidden) heading.focus();
}

setup.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (start.disabled || !displayedMode) return;
  const requestedMode = displayedMode;
  const retry = retryRequest;
  retryRequest = undefined;
  const adaptive = adaptiveTraining.checked;
  const useNext = manualNext.checked;
  const useKeys = requestedMode !== 'ear' || earKeyed.checked;
  selectedKeys = useKeys ? keys.filter(({ id }) => keyInputs.get(id)!.checked) : [];
  if (useKeys && !selectedKeys.length) {
    status.textContent = t('Bitte mindestens eine Tonart wählen.', 'Choose at least one key.');
    options.open = true;
    keyInputs.get('C')!.focus();
    return;
  }
  const clef = clefs.value;
  selectedClefs = clef === 'mixed' ? ['treble', 'bass'] : [clef === 'bass' ? 'bass' : 'treble'];
  const direction = intervalDirection.value;
  directions = direction === 'up' || direction === 'down' ? [direction] : ['up', 'down'];
  intervalLevel = intervalMode.value === 'quality' ? 'quality' : 'number';
  intervalFilter = requestedMode !== 'notes' && useKeys ? {
    number: intervalNumber.value ? Number(intervalNumber.value) : undefined,
    quality: intervalQuality.value ? intervalQuality.value as Quality : undefined,
  } : {};
  const total = retry?.length ?? (count.value === 'custom' ? customCount.valueAsNumber : Number(count.value));
  const limitMs = limit.value === 'none' ? null
    : (limit.value === 'custom' ? customLimit.valueAsNumber : Number(limit.value)) * 1000;
  start.disabled = true;
  status.textContent = '';
  try {
    releaseRound = await holdRound();
    if (!releaseRound) {
      status.textContent = t('Bitte warte, bis das Update abgeschlossen ist.', 'Wait for the update to finish.');
      return;
    }
    if (requestedMode !== 'ear') {
      notationRenderer ??= await import('./notation');
      await notationRenderer.prepareNotation();
    }
    adaptiveProfiles = undefined;
    if (adaptive) {
      try {
        const profiles = await readAdaptiveProfiles(await getDatabase(), requestedMode);
        adaptiveProfiles = new Map(profiles.map(profile => [profile.category, profile]));
      } catch {
        status.textContent = t('Das Übungsprofil ist nicht verfügbar. Die Runde verwendet die Standardauswahl.', 'The practice profile is unavailable. This round uses standard selection.');
      }
    }
    const initial = await getDatabase().then(readRewards).catch(() => undefined);
    startingRewards = initial?.state ?? emptyRewards();
    rewardSettings = initial?.settings ?? defaultRewardSettings;
    roundEarnings = {};
    roundRewards.replaceChildren();
    missed = [];
    repeats = retry;
    difficulty = retry ? undefined : JSON.stringify([requestedMode, selectedKeys.map(key => key.id), requestedMode === 'ear' ? [] : selectedClefs,
      requestedMode === 'notes' ? [] : directions, requestedMode === 'notes' ? '' : intervalLevel, intervalFilter, adaptive, limitMs, total]);
    streak = 0;
    resultMode = undefined;
    roundId = createRoundId();
    saveFailed = false;
    roundMode = requestedMode;
    manualAdvance = useNext;
    round = new Round(total, limitMs, performance.now());
    document.dispatchEvent(new Event('training-state-changed'));
    showQuestion();
  } catch (error) {
    showSetup();
    if (error instanceof UnavailableInterval) {
      options.open = true;
      status.textContent = t('In den gewählten Tonarten und Schlüsseln ist dieses Intervall nicht möglich. Ändere Intervallzahl oder Qualität.',
        'This interval is unavailable in the selected keys and clefs. Change the interval number or quality.');
      return;
    }
    status.textContent = t('Die Runde konnte nicht gestartet werden.', 'The round could not start.');
  } finally {
    start.disabled = false;
  }
});

document.querySelector('#cancel-round')!.addEventListener('click', showSetup);
document.querySelector('#new-round')!.addEventListener('click', showSetup);

retryButton.addEventListener('click', () => {
  retryRequest = [...missed];
  showSetup();
  setup.requestSubmit();
});

document.addEventListener('rewards-changed', () => {
  if (!resultMode) return;
  const id = roundId;
  void getDatabase().then(readRewards).then(({ state, settings }) => {
    if (roundId === id && (state.since >= completedAt || !settings.enabled)) roundRewards.replaceChildren();
  }).catch(() => { /* Keep the last confirmed state. */ });
});
