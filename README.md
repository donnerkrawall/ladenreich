# Ladenreich

Browser-Wirtschaftssimulation als React-Web-App. Du startest mit einem kleinen Kramstand, erledigst Aufträge für Startkapital, optimierst Preise, Aufmachung und Personal und baust dir mit der Zeit größere Betriebe auf. Alles läuft ohne Server und speichert im Browser.

**Demo:** Vorschau-Panel des Coding-Chats (Port 3000) oder lokal `npm install && npm run dev`.

## Spielidee in drei Säulen

- **Aufträge (Freelancing):** Fokus-Auftragsbrett mit drei Karten pro Tag. Jeder Auftrag kostet 1 Fokus (max. 4, +1 alle 30 Minuten). Du wählst **sicher** (10 €, 12 XP) oder **riskant** (60 % für 24 € und 18 XP, 40 % für 3 € und 10 XP). Zwei erfolgreiche Aufträge derselben Art geben eine **Kontaktkarte**, die in einem Betrieb einen Tag lang eine konkrete Aktion auslöst.
- **Betriebe:** Kramstand (320 €) und Laden (1.400 €, Umbau 1.150 €) an 10 Standorten. Drei Kundenarten (Eilig, Genießer, Schnäppchenjäger) reagieren verschieden auf Preis, Aufmachung und Tempo. Die Live-Vorschau zeigt vor dem Übernehmen, was Preisniveau, Aufmachung und deine Schicht ändern. Der Umbau besteht aus konkreten Projekten (Kreidetafel, Sitzbank, Sonnenschirm …) mit Vorher/Nachher, Payback und einem Hinweis, wenn sich ein Projekt am aktuellen Stand nicht lohnt. Ab Level 4 kommt die **Rösterei** als Nebenbetrieb dazu: eigener Kaffee für die eigenen Betriebe.
- **Charakter:** Ein Levelaufstieg gibt 1 Werkzeugpunkt. Vier Startwerkzeuge ändern eine Regel oder Anzeige, sie geben keinen Prozentbonus auf den Umsatz: Kundenblick, Sauberer Aufbau, Lieferfenster, Kassenblick.

## Funktionen (v0.3)

- **D2 Rösterei:** Nebenbetrieb ab Level 4 für 750 €. Drei Regler: Menge (20/40/60 Tassen pro Tag), Qualität (Einfach, Fein, Premium) und Röstung (Hell, Mittel, Dunkel). Eigener Kaffee kostet 0,62–1,27 € pro Tasse statt 1,55 €, wird auf alle Betriebe mit Kaffee aufgeteilt und erhöht je nach Qualität und Röstung die Anziehung. Panel im Betriebe-Tab.
- **A3 Sichtbarer Umbau:** Jede Aufmachungsstufe ist ein konkretes Projekt mit Beschreibung, Kosten, Gewinn vorher/nachher und Payback in Tagen. Lohnt sich das nächste Projekt am aktuellen Stand nicht, steht ein klarer Hinweis dabei. Zurückbauen geht ohne Rückerstattung.
- **B2 Kontaktkarten:** Erfolgreiche Aufträge bauen einen Kontaktstand auf (bei 2 gibt es eine Karte). Karten wirken einen Tag in einem Betrieb: Stammkunden-Tipp (+25 % Kundenstrom), Bauhilfe (+10 % Anziehung), Extra-Lieferung (+20 % Kapazität), Mietnachlass (−20 % Miete).
- **D3 Stadtpuls:** Ein angekündigtes Event pro Woche (Tag 4, 11, 18 …) mit wechselndem Motto. An den zwei Event-Standorten: 30 % mehr Kundenstrom und verschobener Kundenmix. Am Event-Tag bringen Aufträge +6 € und +4 XP extra.
- **D4 Wochenprojekt:** Ein Stadtauftrag pro Woche (Gebäck, Kaffee, Limonade oder Sandwich). Selbst liefern bringt mehr Gewinn und XP, braucht die Ware im Sortiment. Alternativ über einen Partner gegen Gebühr.
- **Export/Import:** Spielstand als Text exportieren und in einem anderen Browser wieder importieren (Fußzeile).
- **Live-Vorschau, Kundenstimmen, Feierabendbericht, Standortwechsel, Onboarding, Offline-Fortschritt (max. 7 Tage, kein XP), Speichern im Browser.**
- **Ruhige, schlichte Oberfläche** ohne Verläufe, Emojis oder Karten-Overkill, bedienbar auf Handy und Desktop.

## Entwicklung

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 86 Tests (Engine, Balance, Runde 3, Runde 4, Oberfläche)
npm run build      # Typprüfung und Produktions-Build
npm run typecheck
```

## Struktur

```
src/game/types.ts      Datenmodelle
src/game/data.ts       alle Zahlen und Texte (Produkte, Standorte, Kundenarten, Projekte, Events, Wochenprojekte, Rösterei, Werkzeuge, Jobs, XP)
src/game/engine.ts     reine Spiellogik (Simulation, Aufträge, Betriebe, Werkzeuge, Kontaktkarten, Stadtpuls, Wochenprojekt, Rösterei, Tagesabschluss, Offline)
src/game/save.ts       Laden, Speichern, Migration v1 → v2, Export/Import
src/components/        Übersicht, Betriebe, Aufträge, Charakter, Dialoge
src/styles.css         schlichtes Design (wenige Farben, klare Schrift, einfache Flächen)
docs/DESIGN-DOKUMENT.md  Formeln, Zahlen, Balance-Messwerte, Entscheidungen
docs/screenshots/      Screenshots der aktuellen Oberfläche (per CI erzeugt)
scripts/screenshots.mjs Aufnahme-Skript für die Screenshots
.github/workflows/     CI: Lockfile pflegen, Screenshots aktualisieren
```

## Doku

- [Design-Dokument](docs/DESIGN-DOKUMENT.md)
- [Roadmap](Roadmap.md)
- [Fortschritt](Fortschritt.md)
- [Hinweise für Agenten](agent.md)
- Ideen-Grundlage: `IDEEN.md` aus dem Chat „Neue Ideen für Sim Game“ (A1, B1, C1/C2, A4, A2, A3, B2, D2, D3, D4 und Standortwechsel + Onboarding sind umgesetzt)

## Grenzen der Demo

- Spielstand liegt nur in diesem Browser. Leeren der Browserdaten löscht ihn; Export/Import sichert ihn als Text.
- Kein Server, kein Login, kein Spielermarkt. Das kommt erst, wenn der Einzelspieler-Kern Spaß macht.
- Screenshots zeigen den Stand v0.3 (mit Runde-4-Nachtrag); die Werte stammen aus einer Test-Sitzung.
