# Betrieb der Demo (Runde 12)

Kurzreferenz für den laufenden Betrieb des MMO-Umbaus.

## Lokal

```bash
export ADMIN_USER=admin
export ADMIN_PASSWORD="ein-langes-eigenes-passwort"
npm install
npm run db:migrate
npm run dev      # http://localhost:3000 (App), http://localhost:8787 (API)
```

`ADMIN_USER` und `ADMIN_PASSWORD` sind Pflicht. Ohne sie startet der Server nicht. In der CI (Screenshots-Workflow) werden pro Lauf zufällige Werte erzeugt.

## Datenbank

- Lokal: PGlite in `.data/pglite` (wird beim ersten Start angelegt, bleibt nach Neustart erhalten).
- Gehostet: `DATABASE_URL=postgresql://…` setzen, dann `npm run db:migrate` und `npm run server`.
- Zurücksetzen der lokalen Datenbank: Ordner `.data` löschen und Server neu starten.
- Migration `002_player_password.sql` ergänzt `players.password_hash`, Migration `003_orders_npcs.sql` legt `order_board`, `order_deliveries` und `world_state.npc_config` an; beide laufen beim Serverstart automatisch mit. Bestehende Datenbanken einfach neu starten (oder `npm run db:migrate`).

## Anmeldung

- Neues Konto: Startbildschirm, Modus „Neues Konto“, Name + Passwort (mind. 4 Zeichen).
- Wieder rein: Modus „Anmelden“, Name + Passwort. Falsche Eingaben ergeben „Name oder Passwort ist falsch.“
- Abmelden über den Link „Abmelden“ unten auf der Seite.
- Passwörter stehen nie im Klartext in der Datenbank (scrypt + Salt).
- Alte Konten ohne Passwort funktionieren mit ihrer bestehenden Sitzung weiter und können per `POST /api/player/password` ein Passwort nachtragen.
- Passwort vergessen ist nicht vorgesehen (kein E-Mail-Reset). Der Besitzer kann in der Datenbank `password_hash` eines Kontos auf `null` setzen; danach braucht der Spieler eine neue Sitzung.

## Zentrale, Fähigkeiten und Appartement (Runde 9)

- Erste Ansicht nach dem Anmelden ist die **Zentrale**: Firmenzentrale (HQ), Appartement, Ladenstraße und Lager an einem Ort.
- **Im Unternehmen arbeiten** (HQ): braucht einen eigenen Betrieb und 1 Fokus; bringt +4 XP und Training für Verkauf und Logistik.
- **Appartement:** Personal einstellen (Aushilfe/Trainer:in/Profi-Coach für eine Fähigkeit), Personal entlassen, Appartement ausbauen (Stufen 1–3, 2–4 Plätze). Personal trainiert nach jedem Tagesabschluss und kostet Lohn.
- **Fähigkeiten** (Verkauf, Handwerk, Logistik, Finanzen; 1–10): wirken je Punkt über 1 mit 2 % auf Nachfrage/Zufriedenheit, Baukosten, Kapazität bzw. laufende Kosten.
- Alles liegt im JSONB-Spielstand des Spielers in der Datenbank; alte Spielstände werden beim Laden ergänzt. Keine neue Migration nötig.

## Navigation (Runde 10)

- Unten stehen fünf feste Haupt-Tabs: **Zentrale**, **Geschäfte**, **Personal**, **Freelancer**, **Markt**. Darüber stehen die Unter-Tabs des gewählten Bereichs (Geschäfte: Verkauf, Produktion, **Filialen**; Markt: Weltmarkt, **Auftragsbörse**, Spieler, Admin).
- **Zentrale:** Kacheln für Figur (Freelancer), Appartement (Personal & Stats), HQ (Übersicht), Geschäfte (Verkauf und Produktion), Lager und Weltmarkt (Markt).
- **Personal & Stats:** Unter-Tab **Appartements** zum Kauf größerer Appartements (Stufen 1–3, 400 €/900 €).
- **Header-Menü:** „Menü“ klappt alle Kategorien aus; ein Klick auf eine Kategorie zeigt ihre Unterkategorien.
- „Läden“ heißt jetzt **Geschäfte** (Verkauf und Produktion).
- Runde 10 ohne neue Migration; Runde 12 ergänzt die Unter-Tabs Filialen und Auftragsbörse sowie Migration 003.

## Filialleitung, NPC-Läden und Auftragsbörse (Runde 12)

- **Filialen (Geschäfte → Filialen):** Der zweite und dritte Betrieb kann eine Filialleitung bekommen (sparsam, Verkäufer, Organisator). Einstellen kostet einmalig 180–220 €, danach 34–42 € Lohn pro Tag. Leitplanken: Preisniveau 80–120 %, Sortiment bis 3 Produkte, Lagerbudget 20–400 €/Tag. Die Filiale braucht keinen Fokus und ist immer besetzt. Pro Tag kommen 1–2 Ausnahme-Karten (max. 4 offen), bei denen du bezahlst oder die Tageswirkung für den nächsten Tagesabschluss wählst.
- **Stadtleben (Geschäfte → Verkauf):** Drei NPC-Läden mit Preis und Spezialität. Einmal pro Woche senkt ein Laden drei Tage um 10 % (nie unter Selbstkosten). In festen Läden reagieren Kunden auf deinen Preis innerhalb ±15 % um den NPC-Preis; darüber sinkt die Nachfrage. An geraden Spieltagen gibt es mit festem Laden einen sicheren Überlauf-Auftrag (1 Fokus, max. 1/Tag) unter Freelancer → Aufträge.
- **Auftragsbörse (Markt → Auftragsbörse):** Feste Vorlagen (20 Kaffee/76 €, 20 Gebäck/56 €, 15 Sandwiches/84 €). Einstellen kostet Lohn + 5 % Gebühr, der Lohn liegt in Treuhand. Liefern aus dem Handelslager; pro Tag 1 eigener Auftrag, 2 Annahmen. Frist bis Ende des nächsten Welt-Tags; danach Lohn zurück, Gebühr bleibt. Bei leerer Börse zeigen zwei NPC-Aufträge pro Welt-Tag den Bedarf.
- **Admin-Vorlage NPC-Läden:** Markt → Admin → „Stadtleben: NPC-Vorlage“. Läden hinzufügen (max. 3), bearbeiten (Name, Standort, Spezialität, Preis, Kurztext, Aktiv), „Vorlage speichern“ oder „Standardvorlage“. Die Vorlage gilt für alle Spieler und Bots und wird bei deren nächstem Laden/Zug übernommen. Preis muss mindestens Einkaufspreis × 1,02 sein.

## Admin

- Admin-Anmeldung im Markt-Bereich unter **Admin** → „Admin: Bots steuern“: die beim Start gesetzten Werte `ADMIN_USER` und `ADMIN_PASSWORD`. Es gibt kein eingebautes Standardpasswort.
- Der technische Admin-Schlüssel für die API bleibt `ADMIN_KEY` (Standard `ladenreich-admin`; im eigenen Betrieb setzen).
- Dort: Bots an/aus, Kasse setzen, Verhalten ändern, Aktionen auslösen, Bots handeln lassen, 1–3 Tage vorspulen, NPC-Vorlage bearbeiten.

## CI

- `Lockfile` hält `package-lock.json` aktuell.
- `Screenshots` erzeugt pro Lauf einen zufälligen Admin-Zugang in der Umgebung, startet Server + Datenbank vor der Vorschau, legt ein Testkonto mit Passwort an, meldet den Admin mit Name und Passwort an, nimmt die Screenshots inkl. Markt-Bereich und Mobilansichten auf und committet sie.
- Hinweis: Ein Commit des Bots `github-actions[bot]` löst wegen `if: github.actor != 'github-actions[bot]'` keine neuen Läufe aus. Nach einem Sync daher einen normalen Commit (oder `workflow_dispatch`) auslösen, damit Screenshots auf dem neuen Stand laufen.
