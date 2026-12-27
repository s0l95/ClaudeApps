# kindlegym – Trainings-Tracker fürs Kindle

Zeigt im Kindle-Browser den nächsten Satz, merkt sich Gewicht und Wiederholungen und füllt sie beim nächsten Mal vor.

**Live:** https://s0l95.github.io/ClaudeApps/kindlegym/

- Für E-Ink gebaut: große Tasten, keine Animation, kein Ton
- Daten bleiben im Browser-Speicher des Geräts. Wer die Browserdaten löscht, löscht auch den Verlauf.
- Der Trainingsplan steht oben in `logik.js` (`PLAN`). Namen darf man ändern, die `id` nicht, sonst reißt der Verlauf ab.

Tests: `node kindlegym/logik.test.js`
