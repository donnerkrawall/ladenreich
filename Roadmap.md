# Roadmap

Stand: 16.12.2026 · Version 0.1 (Prototyp)

Die Roadmap ist in Ausbaustufen gegliedert. Jede Stufe soll spielbar und getestet sein, bevor die nächste beginnt. Reihenfolge und Umfang können sich ändern, wenn Spieltests etwas anderes zeigen.

## M0 – Prototyp v0.1 ✅ (fertig)

Ziel: Der Kern-Loop ist im Browser anklickbar und automatisch getestet.

- [x] Spiellogik als reine Funktionen (Tages-Simulation, Nachfrage, Kapazität, Kosten)
- [x] 4 Produkte, 10 Standorte, 2 Betriebstypen (Kramstand, Laden)
- [x] Preise pro Produkt, Sortiment mit Regalplätzen, Tipp-Preis
- [x] Aufmachung (Deko), Personal (3 Stufen), eigene Schicht
- [x] 5 Freelance-Aufträge mit Energie, Level- und Skill-Voraussetzungen
- [x] 4 Skillzweige mit je 3 Stufen, Skillpunkte nur über Level
- [x] Tagesabrechnung, Tagesbericht, Offline-Fortschritt (max. 7 Tage)
- [x] Speichern im localStorage, Zurücksetzen
- [x] Prognose vor jeder Entscheidung (Gewinn, Verkäufe, Nachfrage, Kapazität)
- [x] 61 automatisierte Tests (Engine, Balance, Oberfläche)
- [x] Dokumentation: Design-Dokument, README, Roadmap, agent.md, Fortschritt

## M1 – Spielbarkeit und Feinschliff (nächste Stufe)

Ziel: Neue Spieler verstehen das Spiel ohne Erklärung, und die erste Woche fühlt sich rund an.

- [ ] Geführtes Onboarding in 5 Schritten mit hervorgehobenen Knöpfen
- [ ] Erfolge/Meilensteine („Erster Laden“, „Erster 500-€-Tag“) als kleines Feedback
- [ ] Preisverlauf und Gewinndiagramm der letzten 14 Tage (Sparkline)
- [ ] Standortwechsel für einen bestehenden Betrieb (Umzug mit Kosten)
- [ ] Mehrere Speicherplätze oder Export/Import des Spielstands (JSON)
- [ ] Tageszusammenfassung im Dashboard um Wochenvergleich erweitern
- [ ] Barrierefreiheit: Fokusführung im Dialog, Tastaturkürzel, Kontraste prüfen
- [ ] Mobile Ansicht auf echten Geräten prüfen und nachbessern
- [ ] Kleinere Balance-Feinjustierung nach ersten Spieltests

## M2 – Tiefe im Laden und in der Wirtschaft

Ziel: Langfristige Motivation ohne Grind. Der Spieler hat echte Strategieentscheidungen.

- [ ] Lieferketten: eigene Rösterei/Bäckerei als Vorproduktion, Vorprodukte lagern und verarbeiten
- [ ] Einkauf mit Mengenrabatt und Verträgen (billig aber unzuverlässig vs. teuer und sicher)
- [ ] Lagerbestand und Lieferzeiten (Kapitalbindung als Entscheidung)
- [ ] Qualitätsstufen für Produkte (z. B. „hausgemacht“) mit höherer Marge
- [ ] Events und Nachfrageschwankungen (Feiertage, Uni-Ferien, Wetter, Straßenfest)
- [ ] Mitarbeiter-Aufgaben: Einkauf, Preisgestaltung, Reinigung – erst selbst, später delegiert
- [ ] Filialleiter als teure Automatisierung
- [ ] Standort-Interaktion: Rabattaktionen, Schaufenster, Nachbarschaftseffekte

## M3 – Echter Multiplayer

Ziel: Die „Spielerwirtschaft“ wird echt. Voraussetzung: Backend und Konten.

- [ ] Backend mit Konten (E-Mail/Google), Spielstand auf dem Server
- [ ] Globaler Spielermarkt für Waren mit echten Preisen
- [ ] Andere Spieler als Konkurrenz am selben Standort (Formel ist vorbereitet)
- [ ] Handelsverträge und Lieferungen zwischen Spielern
- [ ] Städte-Rat mit kleinen Wahlen (freiwillig, kein Zwang)
- [ ] Anti-Cheat: Rate-Limits, Server-autoritative Simulation, Botschutz
- [ ] Faire Startbedingungen für Neue: Startplätze, Aufholmechanik, saisonale Welten

## M4 – Langzeit und Ausbau

- [ ] Weitere Städte oder Stadtteile auf einer Karte
- [ ] Markenaufbau und Reputation
- [ ] Saisonale Welten mit Abschluss-Rangliste und Neustart
- [ ] Kosmetik (Laden-Aussehen) als einzige optionale Bezahlmöglichkeit – nie Vorteile

## Bewusst keine Ziele

- Kein Kampf, keine Raubzüge, kein Krieg um Gebiete
- Keine Echtgeld-Vorteile (Zeit, Skillpunkte, Waren, Kapazität)
- Kein Pflicht-Discord, keine Pflicht-Allianz

## Bekannte Schwächen der aktuellen Version

- Ein Laden am falschen Standort (z. B. Wochenmarkt) bringt kaum mehr als ein Kramstand. Die App weist darauf hin, aber ein Umzug fehlt noch.
- Es gibt noch keinen echten Spielermarkt; Preise und Nachfrage sind simuliert.
- Die 30-Tage-Simulation nutzt eine feste Spielweise. Echte Spieltests stehen aus.
- Die mobile Darstellung ist per CSS vorbereitet, aber nicht auf echten Geräten geprüft.
