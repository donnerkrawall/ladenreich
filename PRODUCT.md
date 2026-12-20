# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Deutschsprachige Menschen, die in kurzen Sitzungen ein kleines Handelsunternehmen aufbauen wollen: erst Aufträge erledigen, dann einen Kramstand, später Laden und Filialen führen. Sie spielen oft am Handy (390 px) oder nebenbei am Desktop. Sie mögen Zahlen, Preise und klare Entscheidungen; kein Kampf, keine Action.

## Product Purpose

Ladenreich ist eine Browser-Wirtschaftssimulation als MMO. Spieler:innen führen ein kleines Unternehmen mit Betrieben, Personal, Werkzeugen und Handelslager und handeln in einer geteilten Welt mit Bots und anderen Spielern. Erfolg heißt: an jedem Spieltag in wenigen Minuten echte Fortschritte machen, Zahlen verstehen und wissen, was als Nächstes zu tun ist.

## Positioning

Die Wirtschaft ist geteilt und echt: Der Server rechnet, der Browser zeigt nur an. Jeder Marktkauf ist eine Datenbank-Transaktion zwischen Spielern oder Bots. Der Einstieg bleibt klein und sofort spielbar (Aufträge finanzieren den Kramstand), die Tiefe kommt über Filialleitung, Auftragsbörse und NPC-Stadtleben.

## Operating Context

Gespielt wird in kurzen Sitzungen: Aufträge erledigen, Preise setzen, Tag abschließen, Markt beobachten, Personal und Filialen steuern. Lokal läuft eine PGlite-Datenbank, gehostet Postgres; Anmeldung mit Name und Passwort. Die Oberfläche ist deutsch und muss auf 390 px ohne waagerechten Überlauf funktionieren.

## Capabilities and Constraints

- Auftragsbrett (Fokus-Aufträge, sicher oder riskant), Firmenarbeit, Kontaktkarten.
- Betriebe: Kramstand und Laden an zehn Standorten, Live-Vorschau, Umbau, Personal, Rösterei, Ladenstraße, Lager, Appartement mit Fähigkeiten und Training.
- Filialleitung für den zweiten und dritten Betrieb mit Leitplanken und Ausnahme-Karten; NPC-Läden als Stadtleben; Spieler-Auftragsbörse; Weltmarkt mit Bots.
- Zentrale, Enzyklopädie, Tutorial, Tagesbericht, Export/Import, Admin-Steuerung.
- Technik: React 19, TypeScript, Vite, Vitest; Spiellogik rein in `src/game/`, SQL nur in `server/db/` und `server/marketService.ts`, Spielzahlen in `src/game/data.ts`. Keine Änderung an Datenbank, Funktionen oder Tests durch reine Oberflächenarbeit.

## Brand Commitments

- Name: Ladenreich. Sprache: kurze, klare deutsche Sätze.
- Eine Akzentfarbe `#1f5c3f`; neutrale Flächen.
- Keine Verläufe, keine Glows, keine Emojis in Überschriften oder Buttons, keine Pill-Badges.
- Ruhiger, eigenständiger Sim-Companies-Stil, aber keine Kopie einer bestehenden Simulation.
- Bestehende Texte, Bezeichnungen und Abläufe bleiben erhalten, wo sie Funktion oder Tests tragen.

## Evidence on Hand

- Produktbeschreibung: `README.md`, Änderungsliste: `Fortschritt.md`, Agentenregeln: `agent.md`.
- Spielzahlen: `src/game/data.ts`; Oberfläche: `src/App.tsx`, `src/components/*`, `src/styles.css`.
- Bildschirmfotos: `docs/screenshots/` (vom Screenshot-Skript `scripts/screenshots.mjs` erzeugt).
- Keine echten Nutzerzahlen, Testimonials oder Markenlogos vorhanden; solche Angaben werden nicht erfunden.

## Product Principles

1. Zahlen zuerst lesbar machen: Geld, Tag, Fokus und Bestände sind die Orientierung.
2. Jede Seite sagt, was jetzt zu tun ist; Aktionen stehen bei den Zahlen, die sie ändern.
3. Dichte ohne Enge: kompakte Zeilen und Tabellen statt großer Kartenflächen.
4. Die Oberfläche bleibt ehrlich: keine erfundenen Kennzahlen, keine dekorative Bewegung.
5. Auf dem Handy genauso bedienbar wie am Desktop.

## Accessibility & Inclusion

- Sichtbarer Tastaturfokus, ausreichende Kontraste (Fließtext mindestens 4,5:1), respektierte Bewegungsreduktion.
- Bedienelemente mindestens 32 px hoch, auf dem Handy gut mit dem Daumen erreichbar.
