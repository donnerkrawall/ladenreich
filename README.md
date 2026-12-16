# Ladenreich

Browser-Wirtschaftssimulation als React-Web-App. Du startest mit einem kleinen Kramstand, erledigst Aufträge für Startkapital, optimierst Preise, Aufmachung und Personal und baust dir mit der Zeit größere Betriebe auf. Alles läuft ohne Server und speichert im Browser.

**Demo:** Vorschau-Panel des Coding-Chats (Port 3000) oder lokal `npm install && npm run dev`.

## Spielidee in drei Säulen

- **Aufträge (Freelancing):** Fokus-Auftragsbrett mit drei Karten pro Tag. Jeder Auftrag kostet 1 Fokus (max. 4, +1 alle 30 Minuten). Du wählst **sicher** (10 €, 12 XP) oder **riskant** (60 % für 24 € und 18 XP, 40 % für 3 € und 10 XP).
- **Betriebe:** Kramstand (320 €) und Laden (1.400 €, Umbau 1.150 €) an 10 Standorten. Drei Kundenarten (Eilig, Genießer, Schnäppchenjäger) reagieren verschieden auf Preis, Aufmachung und Tempo. Die Live-Vorschau zeigt vor dem Übernehmen, was Preisniveau, Aufmachung und deine Schicht ändern.
- **Charakter:** Ein Levelaufstieg gibt 1 Werkzeugpunkt. Vier Startwerkzeuge ändern eine Regel oder Anzeige, sie geben keinen Prozentbonus auf den Umsatz: Kundenblick, Sauberer Aufbau, Lieferfenster, Kassenblick.

## Funktionen (v0.2)

- **Live-Vorschau** an jedem Betrieb: Regler ziehen, Kundenstrom, Zufriedenheit und Gewinn sofort sehen, dann übernehmen.
- **Kundenstimmen und Bedarfskarten:** Sprechblasen wie „Zu teuer!“, „Alles weg!“, „Kein Platz!“, „Zu langsam!“ reagieren live auf die Regler. Mit Kundenblick siehst du den Kundenmix und die Hauptbremse.
- **Feierabendbericht:** Gelaufen, Bremse und die Wahl eines Tagesziels für morgen (Umsatz oder 2 Aufträge, je +15 XP). Mit Kassenblick nennt der Bericht den Verlust in Euro und bietet einen Ein-Klick-Knopf.
- **Standortwechsel** für bestehende Betriebe mit Kosten, neuer Prognose und automatischer Preisanpassung.
- **Onboarding** in fünf Schritten, überspringbar.
- **Offline-Fortschritt:** max. 7 Tage werden nachgeholt, ohne XP. Der Fokus füllt sich auf.
- **Speichern** im Browser (`ladenreich-save-v2`). Alte v1-Spielstände werden übernommen.
- **Ruhige, schlichte Oberfläche** ohne Verläufe, Emojis oder Karten-Overkill, bedienbar auf Handy und Desktop.

## Entwicklung

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 68 Tests (Engine, Balance, Oberfläche)
npm run build      # Typprüfung und Produktions-Build
npm run typecheck
```

## Struktur

```
src/game/types.ts      Datenmodelle
src/game/data.ts       alle Zahlen und Texte (Produkte, Standorte, Kundenarten, Werkzeuge, Jobs, XP)
src/game/engine.ts     reine Spiellogik (Simulation, Aufträge, Betriebe, Werkzeuge, Tagesabschluss, Offline)
src/game/save.ts       Laden, Speichern, Migration v1 → v2
src/components/        Übersicht, Betriebe, Aufträge, Charakter, Dialoge
src/styles.css         schlichtes Design (wenige Farben, klare Schrift, einfache Flächen)
docs/DESIGN-DOKUMENT.md  Formeln, Zahlen, Balance-Messwerte, Entscheidungen
docs/screenshots/      Screenshots der aktuellen Oberfläche
```

## Doku

- [Design-Dokument](docs/DESIGN-DOKUMENT.md)
- [Roadmap](Roadmap.md)
- [Fortschritt](Fortschritt.md)
- [Hinweise für Agenten](agent.md)
- Ideen-Grundlage: `IDEEN.md` aus dem Chat „Neue Ideen für Sim Game“ (A1, B1, C1/C2, A4, A2 und Standortwechsel + Onboarding sind umgesetzt)

## Grenzen der Demo

- Spielstand liegt nur in diesem Browser. Leeren der Browserdaten löscht ihn.
- Kein Server, kein Login, kein Spielermarkt. Das kommt erst, wenn der Einzelspieler-Kern Spaß macht.
- Screenshots zeigen den Stand v0.2; die Werte stammen aus einer Test-Sitzung.
