# Meisterschaftsmodell

Meisterschaft basiert auf gespeicherten Trainingsversuchen. XP, Level und Antwortzeit verändern den Wert nicht. Die Anwendung berechnet Werte getrennt nach Violinschlüssel, Bassschlüssel, 30 Tonarten, 60 Tonart-Schlüssel-Kombinationen und notierten Tonklassen. Visuelle und gehörte Intervalle werden jeweils nach Modus, Intervallzahl und ermittelbarer Qualität ausgewertet. Ein hörbarer Tritonus bildet eine eigene Kategorie, weil sein Halbtonabstand verminderte Quinte und übermäßige Quarte nicht unterscheidet.

Für jeden Bereich gilt

```text
V = min(1, Anzahl / 50)
H = richtige Antworten / alle Antworten im Bereich
A = richtige Antworten / alle Antworten der letzten maximal 30 Versuche
D = min(1, Varianten mit mindestens zwei richtigen Antworten / Zielzahl der Varianten)
P = round(100 × V × (0,35 × H + 0,45 × A + 0,20 × D))
```

Varianten sind bei Notenschlüsseln und Tonarten sieben notierte Tonklassen, bei einzelnen Notennamen zwei Positionen, bei einem Intervallmodus acht Intervallgrößen und bei einer Größe oder Qualität zwei Tonpaare. Für historische Aufgaben ist die Untergliederung auf tatsächlich gespeicherte Merkmale beschränkt. Zeitüberschreitungen zählen als nicht korrekt. Aufeinanderfolgende Antworten gleicher Zeit werden deterministisch nach ID sortiert.

Ohne Daten liegt der Wert bei 0. Bei Daten beträgt er mindestens 1. Er ist auf 89 begrenzt, solange mindestens eine Voraussetzung fehlt. Erforderlich sind 50 Versuche, 90 % Trefferquote in der aktuellen Stichprobe, richtige Antworten in drei Sitzungen und die geforderte Variantenabdeckung. Die Stufen beginnen bei 1, 25, 50, 75 und 90 Prozent. Die Schwellen stehen in `masteryConfig` und die Ansichten zeigen die Stichprobengröße.

Die Übersicht empfiehlt geübte, noch unsichere Bereiche und bietet deren Trainingseinstellungen an. Ohne ausreichende Daten schlägt sie C-Dur vor. Ein Langzeitreset entfernt die ausgewählten Belege. Bereits freigeschaltete Abzeichen bleiben erhalten.
