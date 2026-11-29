# Öffentlicher Rundenzähler

GitHub Pages liefert Homepage, App und den aktuellen Build aus. Eine separate API speichert gemeinsame Zahlen. Ohne konfigurierte API erscheint der Willkommenstext ohne erfundene Werte.

- `GET /rounds` liefert `{ "today": 42, "total": 1234 }`.
- `POST /rounds` akzeptiert ausschließlich `{ "id": "<32 Hex-Zeichen>" }`. Wiederholte IDs zählen genau einmal.
- Der Server verwendet für „heute“ die Zeitzone Europe/Berlin beim Eingang der Quittung. Eine offline beendete Runde zählt an dem Tag, an dem sie nachgemeldet wird. Lokale Statistiken behalten ihre eigene Datumszuordnung.
- Antworten, Modus, Punktestand und Zeitwerte bleiben lokal. Die Quittung enthält keinen Namen, kein Konto und keine Gerätekennung. Die persönliche Statistik kann weiterhin lokal gelöscht oder exportiert werden. Globale Summen gehören nicht zum persönlichen Backup.
- Die Browser-Herkunft ist auf die App-Domain beschränkt. Öffentliche Zähler sind nicht manipulationssicher. Für produktiven Betrieb sind eine Begrenzung der Schreibanfragen und Beobachtung auffälliger Summen auf Hosting-Ebene sinnvoll.

## Hosting der mitgelieferten Referenz-API

`backend/worker.mjs` und `backend/schema.sql` sind für Cloudflare Workers mit D1 vorbereitet. GitHub Pages bleibt unverändert die App-Domain. Die Datenbank und der Worker benötigen einen Hosting-Zugang. Weder ein API-Token noch ein Datenbankpasswort gehört in den Browser oder ins Repository.

1. Die D1-Datenbank `notenlernen-rounds` erstellen.
2. `backend/wrangler.example.toml` in die sichere lokale Wrangler-Konfiguration übernehmen und die D1-Datenbank-ID eintragen.
3. Das SQL-Schema in der Produktionsdatenbank ausführen und den Worker bereitstellen.
4. In GitHub unter **Settings → Secrets and variables → Actions → Variables** die öffentliche Worker-URL einschließlich `/rounds` als `ROUND_COUNTER_URL` hinterlegen. Danach den aktuellen Pages-Workflow neu ausführen. GitHub baut die URL als öffentliche Konfiguration ein. Die Browser-Tests fangen Anfragen an diese URL lokal ab und belasten den produktiven Zähler nicht.
5. Produktiv `GET /rounds` sowie eine vollständig beendete Runde prüfen.

## Wechsel zum automatischen Update

Die letzten beiden öffentlichen Build-Stände mit manueller Update-Oberfläche können über ihre bisherigen Worker-URLs auf den neuen Stand wechseln. Diese Adressen liefern lediglich den aktuellen Worker. Die frühere App wird nicht mitveröffentlicht. Für diese erste Umstellung lässt der Browser den Brücken-Worker erst übernehmen, wenn die alten Tabs geschlossen sind. Der aktuelle Stand prüft anschließend bei App-Start, beim Wiederverbinden, beim Fokuswechsel und regelmäßig im sichtbaren Tab nach Updates. Web Locks schützen laufende Runden und ausstehende Speicherung. Ohne Web Locks übernimmt der Browser das Update nach Schließen der betroffenen Tabs.
