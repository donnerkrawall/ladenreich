# Fortschritt

Arbeitsprotokoll für Ladenreich. Jeder Arbeitsschritt wird hier festgehalten: was fertig ist, was getestet wurde und was als Nächstes kommt.

---

## Runde 1 – 16.12.2026 – Erster spielbarer Prototyp (v0.1)

### Was fertig ist

- **Projekt aufgesetzt:** Vite 8, React 19, TypeScript, Vitest. Kein Backend nötig, Spielstand im localStorage.
- **Design-Dokument** (`docs/DESIGN-DOKUMENT.md`) mit Konzept, allen Formeln, allen Zahlentabellen, Balance-Zielen, Vergleichsrechnungen, 30-Tage-Simulation und offenen Punkten.
- **Spiellogik** (`src/game/`):
  - 4 Produkte, 10 Standorte, 2 Betriebstypen (Kramstand 320 €, Laden 1.400 €, Umbau 1.150 €)
  - Nachfrage-, Preis-, Appeal-, Kapazitäts- und Kostenformeln
  - 5 Freelance-Aufträge, 6 Energie pro Tag
  - 4 Skillzweige mit je 3 Stufen, Skillpunkte nur durch Level
  - Preise pro Produkt, Regalplätze, Deko, Personal (3 Stufen), eigene Schicht
  - Tagesabschluss mit Bericht, Offline-Fortschritt (max. 7 Tage), Speichern/Laden
  - Prognose für heute direkt in der Engine, damit Anzeige und Test dieselbe Formel nutzen
- **Oberfläche** (`src/App.tsx`, `src/components/`):
  - Übersicht mit „Nächster Schritt“, Betriebsprognosen, letzter Abrechnung, Fortschritt
  - Betriebe-Seite mit Preissteuerung, Tipp-Preis, Sortiment, Deko, Personal, Ausbau, Schließen
  - Standortwahl mit Prognose je Standort und Betriebstyp
  - Aufträge mit Voraussetzungen und Bezahlung
  - Charakter mit Level, XP-Balken und Skills
  - Tagesabrechnung als Dialog, „Willkommen zurück“ für nachgeholte Tage, Toast für Fehlermeldungen
  - Gestaltung: Salbeipapier, dunkelgrün, Tomate, Serifen-Überschriften, responsives Raster
- **Dokumentation:** README, Design-Dokument, Roadmap, agent.md, Fortschritt.md, Screenshots unter `docs/screenshots/`.
- **GitHub:** Repository `donnerkrawall/ladenreich` angelegt und mit dem ersten Stand befüllt.

### Was getestet wurde

- `npm test`: **61 Tests bestanden** (3 Dateien).
  - 46 Engine-Tests: Level/XP, Aufträge, Betrieb eröffnen/verwalten, Preis- und Regalregeln, Simulation, Personal, Deko, Tagesabschluss, Offline-Fortschritt, Speichern/Laden, Hinweise.
  - 12 Balance-Tests: Freelancing bleibt unter optimiertem Laden, Tipp-Preise schlagen Referenzpreise (+44 %), Laden schlägt Kramstand, Personal und Deko lohnen sich nur im richtigen Rahmen, alle 10 Standorte mit passender Betriebsgröße profitabel, Umbau-Payback unter 12 Tagen, 30-Tage-Simulation eines sinnvollen Spielers.
  - 3 Oberflächen-Tests (jsdom): Startbildschirm, kompletter Klick-Durchlauf (Auftrag → Kramstand → Tag abschließen → Speichern), Preisänderung ändert Prognose.
- `npm run build`: Typprüfung und Produktions-Build erfolgreich (JS ca. 267 kB, gzip ca. 82 kB).
- **Browser-Prüfung im angeschlossenen Browser** (Dev-Server Port 3000, https-Vorschau):
  - Start mit 300 €, Hinweis „Verdiene Startkapital…“
  - 2 × Aushilfe → 322 €, Kramstand am Wochenmarkt eröffnet → Prognose 112,15 €
  - Preis von Kaffee 4,20 € → 4,40 € ändert die Prognose sofort (112,15 € → 111,65 €)
  - Einstellung ohne Geldzeigt Toast „Nicht genug Geld…“
  - Tag abschließen zeigt Abrechnung (56 Verkäufe, 209,95 € Umsatz, 111,65 € Gewinn, +22 € Aufträge, +18 XP); Tag wechselt auf 2, Energie wieder voll
  - Seiten-Reload: Spielstand bleibt erhalten (Tag 2, 113,65 €)
  - Test mit vorbereitetem Spielstand: 2 verpasste Tage werden beim Laden nachgeholt („Willkommen zurück“, 176,72 € Gewinn), danach Umbau zum Laden, Produkte ins Regal, Deko aufgewertet, zweiter Laden eröffnet (Level 5)
- **Bildschirmfotos:** Desktop-Ansicht „Betriebe“ und Übersicht liegen lokal unter `docs/screenshots/` (Screenshot der mobilen Breite wurde erzeugt; echte Geräteprüfung steht aus). Die Bilddateien und `package-lock.json` wurden noch nicht per API ins GitHub-Repo geladen; der nächste lokale Push ergänzt sie.

### Was als Nächstes kommt

1. Umzug eines Betriebs an einen anderen Standort (bekannte Schwäche: Laden am Wochenmarkt ist schnell eine Fehlinvestition).
2. Onboarding in 5 geführten Schritten.
3. Verlauf der letzten 14 Tage (Umsatz/Gewinn) als kleine Grafik.
4. Onboarding-/Spieltest mit echten Spielern und danach Feinjustierung der Zahlen.
5. Export/Import des Spielstands als JSON.

---

## Runde 2 – offen

- Onboarding und Standortwechsel umsetzen, danach Tests und Fortschritt aktualisieren.
