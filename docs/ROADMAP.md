# Roadmap
Jeder Meilenstein erhält einen eigenen Feature-Branch und einen Pull Request mit dokumentierten Tests und Abnahmekriterien. Nach erfolgreicher Abnahme wird der PR in den Zielbranch gemergt und der Entwicklungsbranch gelöscht.
- M0: Vite/TypeScript, responsive App-Shell, Navigation, Manifest, Service Worker, Offline-/Updatefundament, Pages-Workflow, CI, Storage-Grundlage. Abnahme: Build, Lint, Typecheck, Tests, installierbare Shell, Offline-Neustart nach Cacheaufbau, Update erhält Testdaten.
- M1: Notennamentrainer, 30 Tonarten, Schlüssel, Notensatz, Aufgabenanzahl und Zeitmodus. Abnahme: musikalische Fixtures, eindeutige Antworten, Rundenauswertung.
- M2: visuelle Intervalle mit Richtung und Qualität. Abnahme: korrekte diatonische/chromatische Berechnung und Notation.
- M3: Gehörtraining, lizenzierte Klaviersamples, Offline-Audio. Abnahme: Tonhöhen, Wiedergabe/Wiederholung, Lizenznachweise.
- M4: persistente Statistik, Trends, Historie, Reset je Ebene und Modus, Backup. Abnahme: Isolation, Transaktionen, Migration, Importvalidierung.
- M5: optional adaptives Training, Schwachstellenanalyse. Abnahme: reproduzierbare Auswahl, keine unlösbaren Fragen, Resetintegration.
- M6: Browser-/Gerätematrix, Barrierearmut, Performance, Lizenz-/Datenschutzprüfung, Veröffentlichung. Abnahme: keine offenen kritischen Fehler, dokumentierte reale Gerätetests oder ausdrücklich ausgewiesene Lücken.

## Gamification und diatonisches Training

Version 1.3 erweitert die bestehenden Trainingsmodi um leitereigene Aufgaben, lokale Belohnungen und Meisterschaft. Abnahme und Browsernachweise stehen im zugehörigen Pull Request.
