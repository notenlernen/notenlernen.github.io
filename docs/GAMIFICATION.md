# Belohnungen und Trainingsziele

XP honorieren Übungsaufwand. Eine gewertete Antwort bringt 1 XP, eine richtige zusätzlich 2 XP. Ein bestätigter Abschluss bringt 10 XP, eine verbesserte vergleichbare Bestleistung 15 XP, ein Tagesziel 20 XP, ein Wochenziel 50 XP und eine überwundene Schwachstelle 3 XP. Abbruch lässt Antwort-XP bestehen. Ein Timeout zählt zur Lernstatistik und unterbricht die Folge richtiger Antworten. Er bringt keine Antwort-XP.

XP bleiben über Pausen erhalten. Die nächste Levelgrenze benötigt `round(100 × Level^1,25)` XP zusätzlich. Die Titel wechseln bei Level 1, 6, 11, 21, 36 und 51. Die Beschreibungen der 48 Abzeichen stehen zentral im Katalog in `src/reward-engine.ts`. Die dort definierten Fortschrittsfunktionen sind zugleich die Freischaltbedingungen. Ein Abzeichen behält den Zeitstempel seiner ersten Freischaltung bis zu einem Belohnungs- oder Gesamtreset.

Eine Bestleistung verlangt mindestens zehn Aufgaben und dieselbe Kombination aus Modus, Tonarten, Schlüsseln, Intervallfiltern, Richtungen, Antworttyp, Adaptivität, Zeitlimit und Aufgabenzahl. Die erste Runde liefert die Vergleichsbasis. Höhere Trefferquote zählt als Verbesserung. Bei mindestens 90 % und mindestens gleicher Quote zählt auch ein um mehr als 5 % verbesserter Median korrekter Antwortzeiten. Wiederholungsrunden haben eine eigene Aufgabenbasis und werden für Bestleistungen ausgelassen. Nach drei Fehlern in einer Kategorie gilt diese als Schwachstelle. Mindestens fünf richtige Antworten in Folge über zwei Sessions hinweg belegen eine Verbesserung. Ein erneuter Fehler unterbricht diese Folge.

Tages- und Wochenziele können jeweils einzeln aktiviert und konfiguriert werden. Zielwerte für Neueinstellungen orientieren sich am Median der zuletzt aktiven Tage. Zeitziele summieren sichtbare Übungszeit in Intervallen von höchstens 30 Sekunden ohne Eingabe. Das Tagesdatum folgt der lokalen Zeitzone. Die Woche beginnt auf Deutsch am Montag und auf Englisch entsprechend der Browserregion, sofern die Einstellung nicht geändert wurde. Ein Wochenbonus markiert alle sieben Tage, damit ein Wechsel des Wochenbeginns keine überlappende Auszahlung erzeugt. Historische Aktivität wird 35 Tage vorgehalten. Auszahlungsmarker liegen bis zu 90 Tage plus laufendem Kalendertag vor, ältere Perioden werden dauerhaft geschlossen.

IndexedDB 5 initialisiert Antwort- und Abschluss-XP sowie belegbare Abzeichen aus vorhandenen gültigen Daten. Historische Bestleistungs-, Ziel- und Verbesserungsboni werden nicht nachträglich gebucht. Statistische Antwort- und Rundenschlüssel dienen in derselben Transaktion als Vergabequittungen. Das Belohnungsaggregat enthält die kumulierten XP. Der langlebige Lernverlauf bleibt die Quelle der Meisterschaft. Das Format 2 der lokalen JSON-Sicherung enthält auch Belohnungen und ihre Einstellungen. Ein Format-1-Import kann initialisieren, falls der Browser noch keinen Belohnungsstand hat.

| Reset | Umfang |
| --- | --- |
| Session oder Tag | Nur gewähltes Statistikaggregat |
| Langzeit | Versuchshistorie, Rundengeschichte, adaptives Profil und daraus abgeleitete Meisterschaft im gewählten Modus |
| Belohnungen | XP, Level, Erfolge und sichtbarer Zielfortschritt |
| Gesamt | Statistik, Meisterschaft und Belohnungen |

Konfigurationswerte bleiben bei Resets erhalten. Offene Auszahlungssperren und die Grenze geschlossener Perioden dienen nach einem Reset weiterhin der eindeutigen Vergabe. Ein Belohnungsreset markiert außerdem den Zeitpunkt, vor dem gespeicherte Antworten nicht wieder vergütet werden. Jeder irreversible Reset verlangt eine Bestätigung.

Die Effekte und das Sammeln können in den Zieleinstellungen deaktiviert werden. Animationen beachten die Systemeinstellung für reduzierte Bewegung. Der optionale kurze Dreiklang wird nur außerhalb des Gehörtrainings abgespielt. XP, Ziele, Abzeichen und Meisterschaft verbleiben lokal. Der öffentliche Rundenzähler verwendet weiterhin ausschließlich seine bestehende Rundenquittung.
