# Ladenreich 🛒

Ladenreich ist ein Browser-Wirtschaftsspiel: Du startest mit 300 € und einem Traum. Aufträge bringen Startkapital, ein Kramstand bringt den ersten täglichen Gewinn, und mit Preisen, Sortiment, Aufmachung, Personal und Skills baust du daraus ein kleines Handelsimperium.

> Bildschirmfotos der Oberfläche liegen lokal unter `docs/screenshots/` (Betriebe-Ansicht und Übersicht).

## Was dich erwartet

- **Aufträge (Freelancing):** Fünf Auftragstypen kosten Energie und bringen Geld und Erfahrung. Jeder Skill schaltet einen passenden Auftrag frei und erhöht dessen Bezahlung.
- **Betriebe:** Kramstand oder Laden an zehn Standorten mit eigener Miete, Laufkundschaft, Preisniveau und Konkurrenz.
- **Laden optimieren:** Preise pro Produkt, Sortiment (begrenzte Regalplätze), Aufmachung, Personal und deine eigene Schicht. Jede Änderung zeigt sofort eine Prognose für den heutigen Gewinn.
- **Charakter:** Vier Skillzweige (Verkauf, Handwerk, Logistik, Finanzen) mit je drei Stufen. Skillpunkte gibt es nur durch Levelaufstiege, nie gegen Geld.
- **Tagesabrechnung:** Jeder Tag endet mit einer klaren Abrechnung pro Betrieb. Verpasste Tage werden beim Zurückkommen automatisch nachsimuliert (maximal 7).
- **Kein Pay-to-Win, kein Kampf, kein Zwang zu Discord.** Der Spielstand liegt lokal im Browser (`localStorage`).

## Schnellstart

Voraussetzung: Node.js 20 oder neuer (getestet mit Node 24).

```bash
npm install
npm run dev       # http://localhost:3000
npm test          # 61 Tests (Engine, Balance, Oberfläche)
npm run build     # Typprüfung + Produktions-Build
npm run preview   # Produktions-Build auf Port 3000 ansehen
```

## Erste Schritte im Spiel

1. Öffne den Tab **Aufträge** und mache zwei- bis dreimal die Aushilfe im Café.
2. Öffne **Betriebe** und eröffne am **Wochenmarkt** einen Kramstand (320 €).
3. Stelle im Tab **Betriebe** den Preis ein (der Tipp-Knopf zeigt den gewinnbesten Preis) und schließe den Tag ab.
4. Mit Level 3 baust du den Stand für 1.150 € zum **Laden** aus. Ab Level 5 ist ein zweiter Betrieb erlaubt.
5. Investiere Skillpunkte im Tab **Charakter**, stelle Personal ein und eröffne weitere Betriebe.

## Projektstruktur

```
src/
  game/
    data.ts          Alle Zahlen: Produkte, Standorte, Personal, Skills, Aufträge, Level
    types.ts         Datentypen des Spielstands
    engine.ts        Reine Spiellogik (Tages-Simulation, Aktionen, Offline-Fortschritt)
    save.ts          Speichern/Laden im localStorage
    engine.test.ts   Unit-Tests der Spiellogik
    balance.test.ts  Balancing-Tests inkl. 30-Tage-Simulation
  components/        React-Oberfläche (Übersicht, Betriebe, Aufträge, Charakter, Dialoge)
  App.tsx            Zustand, Tabs, Tag abschließen, Speichern
  App.test.tsx       Oberflächen-Tests (Klick-Durchlauf)
  styles.css         Gestaltung (Salbeipapier, dunkelgrün, Tomate)
docs/
  DESIGN-DOKUMENT.md Konzept, Formeln, Zahlen und Balance
  screenshots/       Bilder der Oberfläche
Roadmap.md           Geplante Ausbaustufen
agent.md             Leitfaden für AI-Agenten und Mitwirkende
Fortschritt.md       Arbeitsprotokoll: fertig, getestet, als Nächstes
```

## Dokumentation

- [Design-Dokument](docs/DESIGN-DOKUMENT.md) – Konzept, Mechanik, Formeln, Tabellen und Balance-Ziele
- [Roadmap](Roadmap.md) – geplante Ausbaustufen
- [Fortschritt](Fortschritt.md) – was fertig ist, was getestet wurde, was als Nächstes kommt
- [agent.md](agent.md) – Regeln und Befehle für die Weiterentwicklung

## Status

Prototyp **v0.1** (16.12.2026). Der Kern-Loop ist spielbar und getestet: Aufträge → Kramstand → Optimieren → Laden → Personal → zweiter Betrieb. Es gibt noch kein Backend und keinen echten Spielermarkt; siehe [Roadmap](Roadmap.md).
