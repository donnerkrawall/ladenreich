# Betrieb der Demo (Runde 5)

Kurzreferenz für den laufenden Betrieb des MMO-Umbaus.

## Lokal

```bash
npm install
npm run db:migrate
npm run dev      # http://localhost:3000 (App), http://localhost:8787 (API)
```

## Datenbank

- Lokal: PGlite in `.data/pglite` (wird beim ersten Start angelegt, bleibt nach Neustart erhalten).
- Gehostet: `DATABASE_URL=postgresql://…` setzen, dann `npm run db:migrate` und `npm run server`.
- Zurücksetzen der lokalen Datenbank: Ordner `.data` löschen und Server neu starten.

## Anmeldung

- Neues Konto: Startbildschirm, Modus „Neues Konto“, Name + Passwort (mind. 4 Zeichen).
- Wieder rein: Modus „Anmelden“, Name + Passwort. Falsche Eingaben ergeben „Name oder Passwort ist falsch.“
- Abmelden über den Link „Abmelden“ unten auf der Seite.
- Passwörter stehen nie im Klartext in der Datenbank (scrypt + Salt).
- Alte Konten ohne Passwort funktionieren mit ihrer bestehenden Sitzung weiter und können per `POST /api/player/password` ein Passwort nachtragen.

## Admin

- Admin-Schlüssel lokal: `ladenreich-admin` (ändern mit `ADMIN_KEY`).
- Im Welt-Tab unter „Admin: Bots steuern“ eingeben. Dort: Bots an/aus, Kasse setzen, Verhalten ändern, Aktionen auslösen, Bots handeln lassen, 1–3 Tage vorspulen.

## CI

- `Lockfile` hält `package-lock.json` aktuell.
- `Screenshots` startet Server + Datenbank vor der Vorschau, legt einen Testspieler an, nimmt die Screenshots inkl. Welt-Tab auf und committet sie.
- Hinweis: Ein Commit des Bots `github-actions[bot]` löst wegen `if: github.actor != 'github-actions[bot]'` keine neuen Läufe aus. Nach einem Sync daher einen normalen Commit (oder `workflow_dispatch`) auslösen, damit Screenshots auf dem neuen Stand laufen.
