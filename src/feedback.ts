import { t } from './language';

export function roundFeedback(rate: number, seed: number): string {
  const choices = rate === 1 ? [t('Fehlerfreie Runde!', 'Perfect round!'), t('Jede Antwort hat gestimmt.', 'You got every answer right.')]
    : rate >= 0.9 ? [t('Fast fehlerfrei. Schau dir die verbleibenden Stolperstellen an.', 'Nearly perfect. Review the few questions that tripped you up.')]
    : rate >= 0.75 ? [t('Du hast den Großteil der Aufgaben richtig gelöst.', 'You answered most questions correctly.')]
    : rate > 0.5 ? [t('Mehr als die Hälfte war richtig. Übe die Fragen weiter, bei denen du unsicher warst.', 'More than half were correct. Revisit the questions you were unsure about.')]
    : rate >= 0.25 ? [t('Einige Aufgaben hast du richtig gelöst. Wiederholen hilft dir, sie sicherer zu erkennen.', 'You got some questions right. Repetition can help you recognise them more confidently.')]
    : [t('Du hast dir Zeit zum Üben genommen. Wiederhole die Grundlagen in deinem Tempo.', 'You made time to practise. Revisit the basics at your own pace.'),
      t('Ein neuer Durchgang mit wenigen Aufgaben gibt dir Zeit, jede Lösung anzuschauen.', 'Try a short round and take time to look at each answer.')];
  return choices[seed % choices.length];
}

