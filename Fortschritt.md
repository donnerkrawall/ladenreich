# Fortschritt

## Runde 2 (16.12.2026, Abend) – v0.2

### Was fertig ist

**Design aufgeräumt**
- Neue Oberfläche nach den Regeln „schlicht und aufgeräumt“: eine Akzentfarbe (dunkles Grün), neutrale Flächen, keine Verläufe, keine Glows, keine Emojis in Überschriften, Buttons oder Marke, keine Pill-Badges, keine Karten-Überladung.
- Klare Typografie (System-Sans), linksbündig, viel Weißraum, Abschnitte mit feinen Trennlinien.
- Mobil: Statistikleiste 2-spaltig, Regler und Preiszeilen einspaltig, Tabs scrollbar, kein horizontaler Überlauf bei 390 px.

**Demo-Ideen aus IDEEN.md eingebaut**
- **A1 Live-Vorschau:** Preisniveau (70–130 %), Aufmachung und eigene Schicht als Regler am Betrieb. Zeigt vor dem Übernehmen Kundenstrom, Zufriedenheit und Gewinn pro Tag mit Differenz. „Übernehmen“ wendet alles an, „Zurücksetzen“ verwirft.
- **B1 Fokus-Auftragsbrett:** 3 Aufträge pro Tag (rotierend aus Verkauf, Handwerk, Logistik, Finanzen), je 1 Fokus. Sicher: 10 € und 12 XP. Riskant: 60 % für 24 € und 18 XP, 40 % für 3 € und 10 XP. Fokus 4/4, +1 alle 30 Minuten, nicht kaufbar. Ergebniszeile direkt auf dem Brett.
- **C1 + C2 Werkzeuge und XP:** vier Startwerkzeuge statt Prozentbaum (Kundenblick, Sauberer Aufbau, Lieferfenster, Kassenblick), je 1 Punkt pro Levelaufstieg. Levelschwellen 25 / 60 / 110 / 200 / 290 XP, Level 3 an Tag 1 erreichbar. XP für Aufträge, Verkaufstage, eigene Schicht, Tagesziel, Aufmachung, Eröffnung, Umbau. XP-Leiste und +XP überall sichtbar.
- **A4 Feierabendbericht:** „Gelaufen“, „Bremse“ und „Morgen“ mit genau einer Entscheidung (Tagesziel: Umsatz oder 2 Aufträge, +15 XP). Mit Kassenblick: Verlust in Euro und Ein-Klick-Knopf (Aushilfe, eigene Schicht, Tipp-Preise, Umbau).
- **A2 Kundenarten und Kundenstimmen:** drei Kundenarten (Eilig, Genießer, Schnäppchenjäger) mit Standortmix, Produkt-Affinität und eigener Preissensitivität. Sprechblasen („Zu teuer!“, „Alles weg!“, „Zu langsam!“, „Kein Platz!“, positive Stimmen) reagieren live auf die Vorschau-Regler. Kundenblick zeigt Mix-Balken und Hauptbremse.
- **Standortwechsel:** bestehende Betriebe umziehen (Kramstand 80 €, Laden 250 €), mit Prognose am neuen Standort, automatischen Tipp-Preisen und Umbenennung des Standardnamens.
- **Onboarding:** fünf Schritte (Auftrag, Kramstand, Vorschau einstellen, Tag abschließen, Werkzeug freischalten), ausblendbar.
- **Offline:** weiterhin max. 7 Tage, jetzt ohne XP; Fokus füllt sich auf. Alte v1-Spielstände werden auf v2 übernommen.

### Was getestet wurde

- `npm run typecheck`: bestanden.
- `npm test`: **68 Tests bestanden** (3 Dateien).
  - Engine: Level, Fokusregeneration, Auftragsbrett (sicher/riskant/Fehlschlag/kein Fokus/falscher Auftrag), Betriebe, Preise, Regalplätze, Logistik-Platz, Aufmachung mit Handwerk-Rabatt, Personal, Umbau, Umzug, Werkzeuge, Simulation, Kundenstimmen, Live-Vorschau, Tagesabschluss, Tagesziele, Offline, Speichern und v1→v2-Migration.
  - Balance: Freelancing max. 62,40 €/Tag im Erwartungswert unter Kramstand 111,64 €/Tag; eigene Schicht > vierter Auftrag; Tipp-Preise +43 %; Standortvergleich; Laden Altstadt 308,27 €/Tag; Aushilfe lohnt sich; Payback 5,9 Tage; Werkzeuge ohne direkten Umsatzbonus; Tag 1 Level 3 erreichbar; 30-Tage-Simulation (Kramstand Tag 1, Level 5 Tag 5, Laden Tag 12, zweiter Laden Tag 23, Kasse 3.021 €, Level 13).
  - Oberfläche: Startbildschirm und Onboarding, kompletter Durchlauf Auftrag → Kramstand → Tag abschließen → Tagesziel wählen → Speichern, Live-Vorschau-Regler mit Übernahme, Werkzeug freischalten.
- `npm run build`: bestanden (JS ca. 278 kB, gzip ca. 85 kB; CSS ca. 12 kB, gzip ca. 3 kB).
- **Browser-Durchlauf** auf der Vorschau (Port 3000): Start, zwei sichere Aufträge, Kramstand am Wochenmarkt, Sprechblase „Kein Platz!“, Preisregler 115 % (Kundenstrom −15, Zufriedenheit −18 %, Gewinn −11 €), Übernehmen (Preise 4,85 € / 3,50 €), Tag abschließen, Bericht mit Bremse, Tagesziel wählen. Danach Midgame-Stand geladen: Kundenmix, Standortwechsel zur Parkwiese (80 €, Prognose, Umbenennung), Kassenblick-Knopf „Aushilfe einstellen (45 €)“ im Bericht. Mobil bei 390 px ohne Überlauf geprüft.
- Screenshots neu aufgenommen: `docs/screenshots/uebersicht-desktop.png`, `auftraege-desktop.png`, `betriebe-desktop.png`, `feierabend-desktop.png`, `charakter-desktop.png`, `uebersicht-mobil.png`, `betriebe-mobil.png`, `auftraege-mobil.png`.

### Was gepusht wurde

- Alle Quell-, Test- und Dokumentationsdateien, `package-lock.json` und die Screenshots auf `main` in `donnerkrawall/ladenreich` (Stand v0.2).

### Was als Nächstes kommt

1. A3 Sichtbarer Umbau (konkrete Projekte mit Vorher/Nachher statt Deko-Stufe).
2. B2 Kontaktkarten aus Aufträgen.
3. D3 Stadtpuls (Event-Tag mit Ankündigung).
4. D4 Wochenprojekt mit eigener Ware.
5. Export/Import des Spielstands als Text.

---

## Runde 1 (16.12.2026) – v0.1

- Spielbarer Prototyp mit Engine, React-Oberfläche, 10 Standorten, 4 Produkten, Personal, Aufmachung, Umbau, Offline-Fortschritt, Speichern.
- 61 Tests, Build erfolgreich, Browser-Durchlauf mit Offline-Test.
- Design-Dokument, README, Roadmap, agent.md angelegt, GitHub-Repo `donnerkrawall/ladenreich` angelegt.
- Offen geblieben und in Runde 2 nachgeholt: `package-lock.json` und Screenshots im Repo.
