# IDEEN.md – Ideen für das Laden-Spiel

Ursprung: Chat „Neue Ideen für Sim Game“ (15 Ideen, Stand 16.12.2026).
Diese Datei wurde im Repo nachgetragen und mit dem geprüften Umsetzungsstand versehen.

Letzte Prüfung: 19.12.2026

**Status:** erledigt / teilweise / offen

## Überblick

| Nr. | Idee | Status |
|---|---|---|
| A1 | Live-Vorschau: „Ein Hebel, ein Satz“ | erledigt – 18.12.2026 (Runde 2) |
| A2 | Bedarfskarten und Kundenstimmen | erledigt – 18.12.2026 (Runde 2, angepasst) |
| A3 | Sichtbarer Umbau: „Mein Stand verändert sich“ | erledigt – 18.12.2026 (Runde 3, angepasst) |
| A4 | Feierabend-Bericht mit genau einer Entscheidung | erledigt – 18.12.2026 (Runde 2, angepasst) |
| B1 | Fokus-Auftragsbrett mit „sicher oder riskant“ | erledigt – 18.12.2026 (Runde 2) |
| B2 | Kontaktkarten statt Prozentboni | erledigt – 18.12.2026 (Runde 3, angepasst) |
| C1 | Werkzeugkasten statt Prozentbaum | teilweise (4 Startwerkzeuge + 2 Zusatzwerkzeuge) |
| C2 | XP fühlen, nicht farmen | erledigt (Runde 2) |
| C3 | Meisterweg ab Stufe 4 | offen |
| D1 | Filialleitung statt zweiter Excel-Tab | erledigt – 19.12.2026 (Runde 12, angepasst) |
| D2 | Nebenbetrieb: eine kleine Rösterei | teilweise (Rösterei Runde 4, vereinfacht) |
| D3 | Stadtpuls: eine Event-Woche, die den Laden verändert | erledigt (Runde 3) |
| D4 | Wochenprojekt mit eigener Ware und seltene Stadtaufträge | erledigt (Runde 3, vereinfacht) |
| E1 | NPC-Konkurrenz als Stadtleben | erledigt – 19.12.2026 (Runde 12, angepasst) |
| E2 | Spieler-Auftragsbörse statt freiem Markt | erledigt – 19.12.2026 (Runde 12, angepasst) |

**Hinweis:** Alle A- und B-Ideen waren bereits vor dieser Prüfung im Spiel umgesetzt. Die Statuszeilen nennen die Runde und die Stellen im Code. Abweichungen von der ursprünglichen Idee stehen jeweils dabei.

---

## A. Laden: Der Capital-Rift-Moment

### A1 – Live-Vorschau: „Ein Hebel, ein Satz“

- **Idee:** Regler ziehen und vor dem Bestätigen drei Zeilen sehen: Kundenstrom, Zufriedenheit, Gewinn. Erst dann bestätigen. Das Werkzeug Kassenblick erweitert die Vorschau.
- **Status:** erledigt – 18.12.2026 (Runde 2)
- **Umgesetzt:** `LivePreview` in `src/components/ShopsPanel.tsx` mit Preisniveau, Umbau-Stufe und eigener Schicht. Die drei Zeilen zeigen Kundenstrom, Zufriedenheit und Gewinn pro Tag mit Delta. „Übernehmen“ und „Zurücksetzen“; Rechnung in `previewShopWith` (`src/game/engine.ts`).
- **Abweichung:** Sortiment, Personal und Standort haben eigene Regler ohne gemeinsame Vorschau. Kassenblick zeigt die Bremse im Feierabendbericht in Euro mit Knopf, nicht den Break-even in der Vorschau.

### A2 – Bedarfskarten und Kundenstimmen

- **Idee:** Drei Kundenarten mit Anteil am Standort, Bedarfstabelle der Produkte und Kundenstimmen wie „Zu teuer!“, „Kein Platz!“, „Zu langsam!“, „Alles weg!“. Kundenblick zeigt Mix und Hauptbremse.
- **Status:** erledigt – 18.12.2026 (Runde 2, angepasst)
- **Umgesetzt:** `CUSTOMER_TYPES` und Produkt-Affinitäten in `src/game/data.ts`; `customerVoices` und `mainBrake` in `src/game/engine.ts`. Im Betrieb stehen die Kundenstimmen, mit Kundenblick zusätzlich Kundenmix und Hauptbremse (`src/components/ShopsPanel.tsx`).
- **Abweichung:** Kundenstimmen sind Textzeilen statt Figuren mit Sprechblasen. Der Mix erscheint nur mit dem Werkzeug Kundenblick. Die Bedarfswerte stecken in den Affinitäten der Produkte, es gibt keine eigene Tabelle in der Oberfläche.

### A3 – Sichtbarer Umbau: „Mein Stand verändert sich“

- **Idee:** Konkrete Projekte (Kreidetafel, Sitzbank, Vitrine …) kaufen, die das Bild und genau eine Regel verändern. Vorschau mit Vorher/Nachher und „Rechnet sich in etwa X Tagen“.
- **Status:** erledigt – 18.12.2026 (Runde 3, angepasst)
- **Umgesetzt:** `PROJECTS` in `src/game/data.ts` (3 Projekte für den Kramstand, 5 für den Laden), `projectPlan` in `src/game/engine.ts`, Anzeige in „Umbau-Projekte und Personal“ (`src/components/ShopsPanel.tsx`) mit gebaut / als Nächstes, Gewinn vorher → nachher, „bezahlt sich in X Tagen“ und Kosten.
- **Abweichung:** 3 bzw. 5 Projekte statt 4–8; keine Sonderausführung über Kontaktkarten.

### A4 – Feierabend-Bericht mit genau einer Entscheidung

- **Idee:** Karten „Gelaufen“, „Bremse“ mit konkretem Knopf und „Morgen“ mit Tagesziel. Offline-Ertrag begrenzt, kein Offline-XP.
- **Status:** erledigt – 18.12.2026 (Runde 2, angepasst)
- **Umgesetzt:** `DayReportModal` in `src/components/Modals.tsx` mit Gelaufen (Gewinn, Umsatz, Aufträge, bediente Kunden, meistverkauftes Produkt, XP), Bremse mit Knopf und Morgen mit Tagesziel. `WelcomeBackModal` für Offline-Tage. `computeBrake` nennt mit Kassenblick den geschätzten Verlust in Euro und die passende Aktion.
- **Abweichung:** Offline-Grenze ist `MAX_OFFLINE_DAYS = 7` Tage statt 8 Stunden, weil ein Spieltag im Spiel 24 Stunden dauert. Kein Offline-XP, Fokus füllt sich offline. Unter „Morgen“ wählt man ein Tagesziel statt eines Auftrags.

---

## B. Freelancing: Aktive Einnahme mit Grenze

### B1 – Fokus-Auftragsbrett mit „sicher oder riskant“

- **Idee:** Drei Auftragskarten mit Zweig, je ein sicherer und ein riskanter Weg. Chance und beide Beträge stehen vorher auf der Karte. Ein Auftrag kostet 1 Fokus; Fokus 4/4, +1 pro 30 Minuten.
- **Status:** erledigt – 18.12.2026 (Runde 2)
- **Umgesetzt:** `JobsPanel` in `src/components/JobsPanel.tsx`, `jobBoardForDay` und `doJob` in `src/game/engine.ts`. Drei Karten rotieren aus den vier Zweigen. „Sicher“ und „Riskant“ zeigen Lohn, Chance und beide Auszahlungen. Fokus 4, Regeneration 30 Minuten, Fokus nicht käuflich. Jeder Auftrag gibt Geld und XP.
- **Abweichung:** Startgeld und Beträge sind an die bestehende Balance angepasst (Start 300 €, Kramstand 320 €).

### B2 – Kontaktkarten statt Prozentboni

- **Idee:** Zwei erfolgreiche Aufträge derselben Art bringen eine Kontaktkarte. Die Karte öffnet für 3 Tage oder einmalig eine konkrete Aktion im Laden.
- **Status:** erledigt – 18.12.2026 (Runde 3, angepasst)
- **Umgesetzt:** `CARDS_PER_SKILL = 2` und `CONTACT_CARDS` in `src/game/data.ts`; `doJob` vergibt die Karte, `useContactCard` setzt sie in einem Betrieb ein (`src/game/engine.ts`). Vier Karten: Stammkunden-Tipp (+25 % Kundenstrom), Bauhilfe (+10 % Anziehung), Extra-Lieferung (+20 % Kapazität), Mietnachlass (−20 % Miete). Anzeige und Einsatz in `src/components/ShopsPanel.tsx`, Fortschritt auf den Auftragskarten.
- **Abweichung:** Karten gelten einmalig für den nächsten Tagesabschluss statt 3 Tage. Pro Betrieb ist nur eine Karte aktiv; ein Vorratslimit von zwei aktiven Karten gibt es nicht.

---

## C. Charakter: Werkzeuge statt Prozentbalken

- **C1 – Werkzeugkasten statt Prozentbaum:** teilweise. Die vier Startwerkzeuge (Kundenblick, Sauberer Aufbau, Lieferfenster, Kassenblick) sind da, dazu Preisblick und Werkzeugkiste. Drei Werkzeuge je Zweig und die weiteren Stufen fehlen noch.
- **C2 – XP fühlen, nicht farmen:** erledigt (Runde 2). Eine XP-Leiste, Stufen mit je 1 Werkzeugpunkt, XP nur für abgeschlossene Aktionen, kein Offline-XP.
- **C3 – Meisterweg ab Stufe 4:** offen.

## D. Fortschritt, Nebenbetriebe und Endgame

### D1 – Filialleitung statt zweiter Excel-Tab

- **Idee:** Der zweite Betrieb läuft mit Leitplanken und Ausnahme-Karten statt Mikromanagement. Der Spieler gibt nur Preisniveau, Sortiment und Budget vor und entscheidet bei Ausnahmen.
- **Status:** erledigt – 19.12.2026 (Runde 12, angepasst)
- **Umgesetzt:** `BRANCH` und `BRANCH_MANAGERS` in `src/game/data.ts`; `hireBranchManager`, `updateBranch`, `fireBranchManager`, `resolveBranchCard`, `branchPrices`, `getBranchProfile` in `src/game/engine.ts`; `src/components/BranchPanel.tsx` unter Geschäfte → Filialen (Karten, Profile einstellen, Leitplanken, Prognose, Entlassen). Drei Profile: Sparsame Leitung (Miete, Unterhalt und Personallöhne −10 %, Anziehung −0,05), Verkaufstalent (Anziehung +0,08, Kosten +10 %), Organisationstalent (Kapazität +12 %, 10 % des Lagerbudgets bleiben als Reserve). Leitplanken: Preisniveau 80–120 % (Tipp-Preis mal Faktor), Sortiment bis 3 Produkte, Lagerbudget 20–400 €/Tag (begrenzt Wareneinkauf). Die Filiale braucht keinen Fokus, ist immer besetzt und führt das Sortiment selbst. Pro Tag 1–2 Ausnahme-Karten (Lieferung ausgefallen, Personal krank, Konkurrenzaktion), höchstens 4 offen je Filiale. Entscheidung: sofort bezahlen oder Tageswirkung (Anziehung/Kapazität) für den nächsten Tagesabschluss. Leitung, Karten und Effekte liegen im Spielstand; alte Stände werden ergänzt.
- **Abweichung:** Nur der 2. und 3. Betrieb (nicht jeder weitere); drei Kartenarten mit je zwei Optionen; Einstellungsgebühr 180/220/200 € und Tageslohn 34/42/38 €; bei Filialen sind direkte Preiseingriffe gesperrt.

### D2 – Nebenbetrieb: eine kleine Rösterei

- **Idee:** Eine kleine Rösterei als Nebenbetrieb.
- **Status:** teilweise. Die Rösterei ist seit Runde 4 da (Menge, Qualität, Röstung, günstigerer Kaffee, Anziehung), aber ohne Verkauf an lokale Cafés.

### D3 – Stadtpuls: eine Event-Woche, die den Laden verändert

- **Idee:** Stadt-Events verändern Kundenmix und Kundenstrom.
- **Status:** erledigt (Runde 3). Vier Events im Wochenrhythmus, drei Tage vorher sichtbar, verschieben Kundenmix und Kundenstrom und bringen Bonus auf Aufträge.

### D4 – Wochenprojekt mit eigener Ware und seltene Stadtaufträge

- **Idee:** Ein Wochenprojekt mit eigener Ware oder Partnerkauf, Belohnung in Geld und XP.
- **Status:** erledigt (Runde 3, vereinfacht). Ein Wochenprojekt pro Woche mit eigener Ware oder Partnerkauf, Belohnung in Geld und XP.

## E. Markt und Konkurrenz

### E1 – NPC-Konkurrenz als Stadtleben

- **Idee:** Benannte NPC-Läden mit sichtbaren Preisen und Spezialitäten, die auf Preise reagieren, einmal pro Woche eine Aktion fahren und kleine Aufträge abgeben. Die Vorlage kann der Admin einstellen.
- **Status:** erledigt – 19.12.2026 (Runde 12, angepasst)
- **Umgesetzt:** Standardvorlage `DEFAULT_NPCS` in `src/game/data.ts`: Bäckerei Krümel (Gebäck, 2,80 €, Wohnviertel), Café am Eck (Kaffee, 3,60 €, Campus), Hafenkiosk (Sandwich, 5,90 €, Hafen). Regeln in `src/game/npcs.ts`: Preistoleranz ±15 % in festen Läden (Nachfragefaktor bis 0,75 bei zu teuer, bis 1,06 bei günstiger), einmal pro Woche (Tage 1–3, dann rotierend) −10 % Aktion für drei Tage, nie unter Einkaufspreis; NPC-Preis muss mindestens Einkaufspreis × 1,02 sein. Sichtbar im Verkauf unter „Stadtleben: NPC-Läden“ (`ShopsPanel.tsx`) mit Preisvergleich zu eigenen Betrieben. Ab geradem Spieltag fragt ein NPC-Laden nach Überlauf-Hilfe (max. 1/Tag, 1 Fokus, sicher, 10 XP) in `JobsPanel.tsx`. Admin-Vorlage liegt in `world_state.npc_config` (Migration `003_orders_npcs.sql`), API `PUT /api/admin/npcs`, Editor im Admin-UI (`WeltPanel.tsx`: Name, Standort, Spezialität, Preis, Kurztext, Aktiv, max. 3 Läden, Standardvorlage). Neue Vorlage gilt beim nächsten Laden/Zug der Spieler und Bots.
- **Abweichung:** NPC-Läden sind Preissignal und Auftraggeber, kein eigener Warenfluss; Kramstände sind von der Konkurrenz ausgenommen. Die Standardläden stehen bewusst nicht an den Balance-Teststandorten Markt, Altstadt, Parkwiese und Einkaufsmeile. Eine Wochenaktion nur für den ersten aktiven Laden, rotierend alle 7 Tage ab Tag 1.

### E2 – Spieler-Auftragsbörse statt freiem Markt

- **Idee:** Standardisierte Gesuche: Spieler stellen feste Aufträge ein, andere liefern aus ihrem Handelslager. Lohn im Treuhand, kleine Gebühr, NPC-Aufträge als Ersatz, wenn die Börse leer ist.
- **Status:** erledigt – 19.12.2026 (Runde 12, angepasst)
- **Umgesetzt:** Migration `003_orders_npcs.sql` (`order_board`, `order_deliveries`), Regeln in `src/game/orders.ts`, Zahlen in `src/game/data.ts` (`ORDER_RULES`, `ORDER_TEMPLATES`, `NPC_ORDER_TEMPLATES`), `OrderService` in `server/marketService.ts`, Routen `GET /api/orders`, `POST /api/orders {templateId}`, `POST /api/orders/:id/deliver`, UI `src/components/OrderBoardPanel.tsx` unter Markt → Auftragsbörse. Drei feste Vorlagen: 20 Kaffee für 76 €, 20 Gebäck für 56 €, 15 Sandwiches für 84 €. 5 % Einstellgebühr (Geldsenke), Lohn sofort in Treuhand, keine Gebühr auf den Lohn. Pro Tag 1 eigener Auftrag und höchstens 2 Annahmen. Frist bis Ende des nächsten Welt-Tags; läuft der Auftrag ab, kommt der Lohn zurück, die Gebühr bleibt. Gelieferte Ware geht an den Einsteller ins Handelslager. Ist kein Spieler-Auftrag offen, zeigen zwei NPC-Aufträge pro Welt-Tag, was die Stadt braucht.
- **Abweichung:** Nur feste Vorlagen statt freier Menge und freien Preises (Lohn im Band ±15 % um den Referenzpreis wäre möglich, die UI bietet nur die drei Vorlagen). Frist in Welt-Tagen statt „bis morgen Abend“. NPC-Aufträge werden aus dem Welt-Tag erzeugt und nicht dauerhaft gespeichert. Der Weltmarkt mit Angeboten bleibt daneben bestehen.
