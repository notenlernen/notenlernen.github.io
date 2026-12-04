# Changelog

## 1.3.0

- Diatonische Noten- und Intervallaufgaben für 30 Tonarten, einschließlich optional tonartgebundener Gehörübungen und Wiederholung falsch beantworteter Aufgaben.
- Lokale XP, Level, Erfolge, Trainingsziele und eigenständige Meisterschaft mit erweiterten Rundenergebnissen.
- IndexedDB-Schema 5 mit historischer Initialisierung, unabhängigen Resets und Backupformat 2.

## Unreleased

## 1.2.0

- Überarbeitete Schaltflächen und kurzer Willkommenstext.
- Automatische Updates außerhalb aktiver Runden. GitHub Pages liefert ausschließlich den aktuellen App-Build aus.
- Optionaler öffentlicher Rundenzähler mit separater API und lokalem Nachsenden abgeschlossener Offline-Runden.

## 1.1.0

- Schnellstart mit fünf Aufgaben ohne Zeitlimit. Weitere Rundeneinstellungen sind aufklappbar.
- Größere Navigations- und Antwortflächen, kurze Anweisungen und sichtbarer Fortschritt.
- Optionales Weitergehen im eigenen Tempo mit Textfeedback und Tastaturfokus.
- Notenschrift passt sich schmalen Bildschirmen an. Systemfarben und Tastaturfokus unterstützen kontrastreiche Darstellung.

## 1.0.0 – M6

- Englische Oberfläche und Notenbezeichnungen zusätzlich zu Deutsch.
- Notensatz wird erst bei Bedarf geladen und bleibt nach dem vollständigen Download offline nutzbar.
- Barrierefreiheits-, Ressourcen- und Sprachprüfungen im Browsertest.
- Zweisprachige Datenschutz- und Lizenzhinweise sowie dokumentierte Browser- und Geräteabnahme.

## 0.6.0 – M5

- Optionale adaptive Auswahl für alle drei Trainingsmodi.
- Übungsschwerpunkte in der lokalen Statistik.
- IndexedDB-Schema 3 gewinnt Profile aus vorhandenen Antworten. Resets und ältere Backups berücksichtigen die Profile.

## 0.5.0 – M4

- Lokale Trainingsstatistik mit Session-, Tages- und Langzeitsummen, Trend, Historie, Bestleistungen und Kategorieauswertung.
- Unabhängige, bestätigungspflichtige Statistikresets mit Modusfilter.
- Versionierter JSON-Export und validierter atomarer Import. IndexedDB-Schema 2 erhält vorhandene Einstellungen und Datensätze.

## 0.4.0 – M3

- Gehörtraining mit lokal gespeicherten, frei lizenzierten Klaviersamples, Richtungswahl und wiederholbarer Wiedergabe.
- Beginn des Antwort-Countdowns nach dem ersten Abspielen. Die Offline-Statusanzeige umfasst die Klaviersamples.

## 0.3.0 – M2

- Visuelles Intervalltraining von Prime bis Oktave mit Intervallzahl und optionaler Qualität.
- Aufwärts-, Abwärts- und gemischte Aufgaben mit zwei notierten Tönen.
- Gemeinsame Rundeneinstellungen, Zeitwertung und Updatesperre für beide Trainingsmodi.

## 0.2.0 – M1

- Notennamentrainer mit SVG-Notensatz, 30 Tonarten, Schnellwahl, Violin- und Bassschlüssel sowie deutschen Notennamen.
- Konfigurierbare Aufgabenzahl und Zeitlimits, automatischer Aufgabenwechsel und Rundenauswertung.
- Aktualisierungen warten auf das Ende aktiver Runden in allen Tabs.
- Pages-Workflow prüft die Veröffentlichungsquelle und die online erreichbare Build-Version.

## 0.1.0 – M0

- Vite- und TypeScript-Grundlage mit responsiver App-Shell, Tastaturfokus, Navigation und lokal gespeicherter Darstellung.
- Installationsmanifest und App-Icons, versionierte Offline-Shell und bestätigungspflichtige Updates.
- Versioniertes IndexedDB-Schema für Einstellungen und spätere Trainingsstatistik.
- Unit-, Integrations- und Browserprüfungen sowie GitHub-Actions-Workflow mit Pages-Veröffentlichung für geprüfte Builds von `main`.

## Vor 0.1.0

- Initiale Projektspezifikation, Architektur, Roadmap und Teststrategie.
