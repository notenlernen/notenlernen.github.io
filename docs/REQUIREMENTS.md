# Anforderungen v0.1
Responsive, kostenlose, werbefreie PWA für Smartphone, Tablet und PC, ohne Konto oder Tracking. Der optionale gemeinsame Rundenzähler nutzt eine schreibfähige API. Deutsch (deutsche Notennamen H/B), Englisch als zusätzliche Sprache. Touch, Maus, Tastatur; Hoch-/Querformat; Hell/Dunkel/System.
## Training
Notennamen, visuelle Intervalle, Gehörintervalle getrennt. Violin-/Bassschlüssel einzeln oder gemischt; echte Notenschrift mit Hilfslinien, Vorzeichen und korrekten Tonartvorzeichnungen. Je 15 Dur- und Molltonarten einschließlich enharmonischer Varianten einzeln wählbar; Schnellwahl alle Dur/Moll, bis zwei Vorzeichen, alle. Vier eindeutige Antwortoptionen, Zufall und optional adaptives Training. Intervalle Prime bis Oktave, optional darüber; Grundmodus Intervallzahl, erweitert Qualität (rein, klein, groß, vermindert, übermäßig); auf-/abwärts/gemischt. Gehörtraining mit wiederholbarer Wiedergabe natürlicher, nachweislich frei lizenzierter Klaviersamples.
## Runden
5/10/15/20/30/50/100 oder benutzerdefinierte Aufgaben; optional 3/5/10/15 Sekunden oder eigenes Zeitlimit pro Aufgabe. Countdown, Timeout falsch und separat zählen, nach Feedback automatisch weiter. Rundenauswertung ohne Einzelfragenliste: richtig, falsch, Timeout, Quote, schnellste richtige Antwort, langsamste und mittlere beantwortete Reaktionszeit, Gesamtdauer. Timeout nicht in Antwortzeitmittel.
## Statistik
Nur lokal in IndexedDB. Runde, Session, Kalendertag (lokale Zeitzone), Langzeit getrennt; Trends, Historie, Bestleistungen, Fehler nach Modus/Tonart/Schlüssel/Intervall. Session- und Tagesreset unabhängig von Langzeitdaten; Langzeitreset löscht zugehörige Historie, Bestleistungen und adaptive Profile, nicht Einstellungen. Gesamtreset und Auswahl einzelner Trainingsmodi. Bestätigung aller Resets, zusätzliche explizite Bestätigung für Langzeit/Gesamt. Atomare Transaktionen. Keine automatischen Löschungen bei Updates. Lokaler optionaler Backup-Export/Import ohne Cloud.
## Betrieb
HTTPS, installierbar soweit Browser unterstützt, nach initialem vollständigem Download offline einschließlich Audio. Updates automatisch erkennen und außerhalb aktiver Runden anwenden, Datenmigrationen testen. Das Training bleibt offline nutzbar. Nur der optionale gemeinsame Rundenzähler verwendet einen externen Laufzeitdienst. Browserdatenlöschung kann Statistik vernichten; Geräte synchronisieren nicht.

## Tonartgebundenes Training und Motivation

Tonartgebundene Aufgaben verwenden ausschließlich Töne derselben Dur- oder natürlichen Molltonleiter. Lokale XP, Abzeichen, Meisterschaft und konfigurierbare Ziele motivieren ohne Zeitdruck. Die [Belohnungsspezifikation](GAMIFICATION.md) beschreibt Regeln, Datenhaltung und Resets.
