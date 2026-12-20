# Ladenreich – Design-Dokument

Stand: Runde 12 (v0.7: Filialleitung, NPC-Stadtleben, Auftragsbörse; MMO-Umbau ab Runde 5). Alle Spielzahlen stehen in `src/game/data.ts`, Marktregeln in `src/game/market.ts`, NPC-Regeln in `src/game/npcs.ts`, Börsenregeln in `src/game/orders.ts`.

## 1. Leitlinien

- Kein Kampf, kein Pay-to-Win, kein Warte-Simulator. Wirtschaftlicher Wettbewerb („PvP“) heißt: Preise, Standorte und Handel zwischen Spielern.
- Eine geteilte Welt auf einem Server mit Datenbank. Browser ist Anzeige, nicht Quelle der Wahrheit.
- Jede Funktion muss eine Entscheidung sichtbar verändern. Keine versteckten Formeln.
- Ruhige, sachliche Oberfläche: eine Akzentfarbe (#1f5c3f), neutrale Flächen, klare Schrift, viel Weißraum, keine Verläufe oder Emojis. Neue Welt- und Admin-Ansichten halten sich daran.

## 2. Architektur (MMO)

```
Browser (src/)
  App.tsx, components/*      nur Anzeige, lokale UI-Zustände (Regler, Formulare)
  api.ts                     fetch-Client: Sitzung, Aktionen, Markt, Admin, Welt
        │  HTTP /api/...  (JSON, benannte Befehle)
        ▼
Server (server/, Node + tsx)
  app.ts                     Routen, Auth (Spieler-Token, Admin-Login und Admin-Schlüssel), Fehler → {error}
  bots.ts                    Bot-KI + Admin-Aktionen
  marketService.ts           Marktkäufe und Auftragsbörse (OrderService) als Datenbank-Transaktionen
  world.ts                   Welt-Snapshot (Spieler, Bots, Angebote, Geschäfte, NPC-Vorlage, Protokoll)
  db/db.ts                   Db-Schnittstelle, Treiber: PGlite (lokal) | pg (gehostet)
  db/migrate.ts              Migrationen aus server/db/migrations/*.sql
  db/repos.ts                SQL-Zugriff (PlayerRepo, MarketRepo, OrderRepo, BotRepo, WorldRepo, ActionLogRepo)
        ▼
PostgreSQL (lokal PGlite/WASM in .data/pglite, gehostet z. B. Supabase)
```

**Trennung:** Reine Spiellogik in `src/game/` (engine, actions, market, npcs, orders, save). SQL nur in `server/db/` und `marketService.ts`. Treiberwechsel nur über `DATABASE_URL`; PGlite und `pg` nutzen dieselben Abfragen und Migrationen.

**Aktionen:** Der Browser kennt keine Mutationen am Spielstand. Jede Änderung ist ein `PlayerAction`-Befehl (`src/game/actions.ts`) an `POST /api/player/action`, ausgeführt von `applyPlayerAction()` mit der Engine auf dem Server und gespeichert in `players.state`. Die vollständige Liste umfasst Aufträge, Preise, Live-Vorschau-Übernahme, Aufmachung, Personal, Umbau, Umzug, Öffnen/Schließen, Rösterei, Wochenprojekt, Werkzeuge, Tagesziel, Tag abschließen, Onboarding.

**Sitzung und Anmeldung:** `POST /api/players {name, password}` legt ein Konto an und liefert `playerId` + `token`; der Browser speichert beides (`ladenreich-mmo-session-v1`). `POST /api/auth/login {name, password}` meldet sich mit Name und Passwort an und liefert dieselbe Sitzung (gleicher `playerId` + `token`). Passwörter werden in `server/auth.ts` mit scrypt und zufälligem Salt gehasht (`players.password_hash`), nie im Klartext gespeichert und mit `timingSafeEqual` geprüft. Bots haben kein Passwort und können sich nicht anmelden. Weitere Aufrufe senden `x-player-id` und `x-player-token`; alte Sitzungstoken bleiben gültig. Beim Fortsetzen holt `advanceOffline` verpasste Tage nach (max. 7, kein XP).

**Weltuhr:** `world_state.clock_offset_ms` verschiebt die Spielzeit für alle. `worldNow = Date.now() + offset`. Admin-Vorspulen erhöht den Versatz um Tage × 24 h; Spieler- und Bot-Zustände holen die Tage über die bestehende Offline-Logik nach. `world_state.tick` zählt Bot-Ticks.

## 3. Datenbankschema (`001_init.sql`, `002_player_password.sql`, `003_orders_npcs.sql`)

| Tabelle | Spalten (wesentlich) | Zweck |
|---|---|---|
| `players` | `id uuid pk`, `name unique`, `is_bot`, `session_token`, `password_hash` (Migration 002, `scrypt$salt$hash`), `cash`, `day`, `level` (gespiegelt aus `state`), `state jsonb`, `stock jsonb`, Zeitstempel | Spieler und Bots; `state` = kompletter GameState (Version 2), `stock` = Handelslager `{produkt: menge}`, `password_hash` nur für Menschen |
| `bot_configs` | `player_id pk → players`, `enabled`, `behavior jsonb`, `last_produced_day`, `last_tick_at` | Steuerung der Bots |
| `market_listings` | `id`, `seller_id`, `product_id`, `quantity > 0`, `price_per_unit > 0`, `created_at`; Index (product_id, price_per_unit) | Angebote |
| `market_trades` | `id`, `listing_id` (null bei Komplettverkauf), `buyer_id`, `seller_id`, `product_id`, `quantity`, `price_per_unit`, `total`, `world_day`, `created_at` | jeder Kauf |
| `order_board` | `id`, `creator_id → players`, `product_id`, `quantity > 0`, `reward > 0`, `fee`, `created_world_day`, `due_world_day`, `status` (`open`/`delivered`/`expired`), `taker_id`, Zeitstempel | E2: feste Aufträge der Spieler; Lohn liegt bis Lieferung oder Ablauf in Treuhand |
| `order_deliveries` | `id bigserial`, `order_id → order_board`, `taker_id`, `is_npc`, `npc_name`, `product_id`, `quantity`, `reward`, `world_day`, `created_at` | E2: jede Lieferung (Spieler oder NPC-Ersatz) |
| `action_log` | `id bigserial`, `player_id`, `type`, `payload jsonb`, `created_at` | Protokoll (Spieler, Bots, Admin, Markt, Börse) |
| `world_state` | `id = 1`, `clock_offset_ms`, `tick`, `npc_config jsonb` (Migration 003), `updated_at` | Weltuhr und E1-Vorlage der NPC-Läden |
| `schema_migrations` | `version pk`, `name`, `applied_at` | Migrationen |

Migrationen laufen in einer eigenen Transaktion, werden in `schema_migrations` vermerkt und sind wiederholbar. Gehostet: `DATABASE_URL=postgresql://... npm run db:migrate` und `npm run server` (Supabase: Verbindungsstring aus Project Settings → Database).

## 4. Spielermarkt

- Regeln: max. 4 offene Angebote je Spieler, 1–50 Stück je Angebot, Preis 0,05–999 €, Menge muss im Handelslager liegen (`src/game/market.ts`).
- **Kauf** (`MarketService.buyListing`) ist eine Transaktion: Angebot mit `for update` sperren, eigenes Angebot ablehnen, Käufer- und Verkäuferzustand laden, Kasse prüfen und buchen, Lager fortschreiben, Angebotsmenge kürzen oder löschen, Handel eintragen, Protokoll schreiben. Bei Komplettverkauf wird `listing_id` im Handel `null` (Angebot existiert nicht mehr).
- **Anbieten/Zurückziehen** sind ebenfalls Transaktionen. Zurückziehen bringt die Menge ins Lager zurück.
- **Spieler** erhalten Lager nur durch Käufe (starten mit leerem Lager).
- **Bots:** einmal pro eigenem Spieltag produzieren sie eine Charge von `10 + 4 × Handelsfreude` Stück eines Produkts (`(Bot-Index + Spieltag) mod 4`) und stellen sie ein. Angebotspreis = `Einkaufspreis × (1 + 0,08 + 0,07 × Preisverhalten)`, unterbietet aber ein günstigeres Angebot bis zur Untergrenze `Einkaufspreis × 1,04` um 0,05 €. Kaufgrenze = `Einkaufspreis × (1 + 0,05 + 0,10 × Handelsfreude)`. Bots kaufen günstigste Angebote anderer Spieler zuerst, höchstens 3 Käufe je Tick, je Produkt höchstens einer, bis 8 Stück im Lager.
- **Wirtschaftliche Bedeutung:** Einkaufspreis der Betriebe bleibt fest; der Markt ist zusätzliche Einnahmequelle (billig kaufen, teurer an bots verkaufen). Anbindung an den Wareneinsatz der Betriebe ist als nächster Schritt geplant.

## 5. Bots

| Bot | Preisverhalten | Handelsfreude | Arbeitsfleiß | bevorzugte Standorte |
|---|---|---|---|---|
| Mara Kessler | 0,6 | 1,3 | 1,2 | Wohnviertel Süd, Parkwiese, Altstadtgasse |
| Tobias Brandt | 1,4 | 0,7 | 1,0 | Uni-Campus, Bahnhofsvorplatz, Büroviertel |
| Yusuf Demir | 1,0 | 1,0 | 1,4 | Altstadtgasse, Wochenmarkt, Uni-Campus |
| Lena Hoffmann | 0,8 | 1,6 | 0,9 | Hafenpromenade, Parkwiese, Wohnviertel Süd |
| Piet Sanders | 1,2 | 0,8 | 1,1 | Gewerbehof, Einkaufsmeile, Büroviertel |

- Start wie ein Mensch: `createInitialState` mit 300 €, Level 1, gleiche Regeln und Engine-Funktionen.
- **Tick** (alle 5 s, `BOT_TICK_MS`): verpasste Tage nachholen → Aufträge (riskant ab Arbeitsfleiß ≥ 1,1, Anzahl abhängig vom Arbeitsfleiß) → Kramstand eröffnen, wenn Kasse ≥ 330 €, sonst später; ab Level 3 und Kasse ≥ 1.520 € auch Laden; Personal (Aushilfe, wenn Platz und Geld), Aufmachung (wenn Kasse ≥ Kosten + 220 €), Umbau zum Laden ab 2.400 € → Preise an Nachfrage und Verhalten setzen (`Tipp × (0,88 + 0,14 × Preisverhalten)`, mind. Einkauf × 1,05) und Konkurrenz am selben Standort um 0,05 € unterbieten → Markt (Produktion, Angebot, Käufe).
- **Sichtbare Steuerung:** Admin-UI im Welt-Tab (an/aus, Kasse, Verhalten niedrig/mittel/hoch = 0,5/1/1,5, Aktionen Auftrag/Betrieb/Preise/Markt, Bots handeln lassen, 1–3 Tage vorspulen). Anmeldung mit Admin-Name und Admin-Passwort über `POST /api/admin/login` (Env `ADMIN_USER` und `ADMIN_PASSWORD`, beide Pflicht), Antwort ist das Admin-Token. Die Admin-API akzeptiert weiterhin den Header `x-admin-key` (Env `ADMIN_KEY`, Standard lokal `ladenreich-admin`) oder das Token aus dem Login.
- **Grenzen:** Bots nutzen noch keine Rösterei und keine Kontaktkarten; Kasse kann durch Investitionen kurzfristig negativ werden. Beides ist offen.

## 6. Spielregeln (unverändert aus v0.2/v0.3)

**Ressourcen:** Kasse 300 € Start, Fokus 4/4 (+1 alle 30 Min, Auftrag oder eigene Schicht kostet 1), XP (Levelschwellen 0, 25, 60, 110, 200, 290, 400, 530, 680, 850, 1040, …), Werkzeugpunkte 1 pro Levelaufstieg. Tagesziel: Umsatz ca. 5 % über Vortag (min. 60 €) oder 2 Aufträge → +15 XP.

**Werkzeuge:** Kundenblick, Sauberer Aufbau (15 % weniger Aufmachung/Umbau), Lieferfenster (+1 Regalplatz, +10 % Kapazität), Kassenblick (Verlust in € und Knopf im Bericht); weitere Werkzeuge: Preisblick (Marge pro Stück), Werkzeugkiste (mit Sauberer Aufbau weitere 10 % Rabatt: Faktor 0,85 × 0,90). Kein Werkzeug erhöht den Umsatz direkt.

**Aufträge:** 3 von 4 Arten täglich; sicher 10 € / 12 XP, riskant 60 %: 24 € / 18 XP, 40 %: 3 € / 10 XP. Zwei erfolgreiche Aufträge derselben Art → Kontaktkarte (Stammkunden-Tipp +25 % Kundenstrom, Bauhilfe +10 % Anziehung, Extra-Lieferung +20 % Kapazität, Mietnachlass −20 % Miete; gilt einen Tagesabschluss in einem Betrieb).

**Betrieb:**

```
Besucher = footTraffic * (1 - 0.1 * competition) / (1 + 0.5 * weitere eigene Betriebe) * Eventfaktor
Anziehung = 1 + 0.07 * Aufmachung + Service - 0.05 (unbesetzt) + 0.06 (eigene Schicht) + Rösterei-Bonus
Kapazität = (Basis + Personal * Bonus) * 1.1 (Logistik) * 0.75 (unbesetzt, ohne Schicht) * 1.1 (eigene Schicht)
Verkäufe = Nachfrage * min(1, Kapazität / Summe Nachfrage);  Wareneinsatz = Σ Verkäufe * Einkaufspreis − Rösterei-Ersparnis
Gewinn = Umsatz - Wareneinsatz - Miete - Löhne - Aufmachungskosten
```

Produkte (Einkauf / Basis / Beliebtheit): Kaffee 1,55 / 3,80 / 1,2; Gebäck 1,05 / 2,80 / 1,0; Sandwich 2,55 / 5,60 / 0,8; Limonade 1,25 / 3,20 / 0,9. 10 Standorte (Wochenmarkt bis Einkaufsmeile) mit Mix aus Eilig/Genießer/Schnäppchenjäger, Miete, Laufkundschaft, Preisniveau. Preisfaktor = `clamp(2.1 - (Preis/Referenz) * Sensitivität, 0.2, 1.6)`. Tipp-Preis = `Referenz + Einkauf/2` auf 5 Cent.

**Stadtpuls:** Event an Tag 4, 11, 18, 25 … (4 Events im Wechsel), Event-Standorte +30 % Kundenstrom, anderer Mix, Aufträge +6 € / +4 XP. **Wochenprojekt:** ein Stadtauftrag pro Woche (Frist Tag 7, 14, …), selbst liefern (Einkauf abgezogen, mehr Gewinn/XP) oder Partner (feste Kosten). **Umbau-Projekte:** Aufmachung +7 % Anziehung je Stufe, Vorher/Nachher, Payback nur bei Zuwachs, sonst Hinweis „Lohnt sich am aktuellen Stand gerade nicht“. **Rösterei (D2):** ab Level 4, 750 €, Menge 20/40/60 Tassen, Qualität Einfach 0,65 €/Fein 0,80 € (+2 %)/Premium 1,15 € (+4 %), Röstung Hell ×0,95 (+0)/Mittel ×1,00 (+1 %)/Dunkel ×1,10 (+2 %), Ersparnis = min(verkaufte Kaffeetassen, Tassen je Betrieb) × (1,55 € − Röstpreis).

**Feierabendbericht:** Gelaufen / Bremse (mit Kassenblick in € und Knopf) / Morgen (Tagesziel). Offline max. 7 Tage, kein XP, keine eigene Schicht.

**Balance-Messwerte (Tag 1–3, unverändert):** Kramstand Wochenmarkt Tipp 111,64 €/Tag; Kramstand Wochenmarkt Referenz 77,79 €/Tag; Laden Altstadtgasse 308,27 €/Tag. Die 30-Tage-Simulation läuft durch.

## 6b. Zentrale, Fähigkeiten und Appartement (Runde 9)

- **Zentrale als Homepage:** Der Tab `overview` heißt „Zentrale“ und ist die erste Ansicht. Aufbau: Erste Schritte (wenn aktiv), Nächster Schritt, dann ein Raster mit **Firmenzentrale (HQ)**, **Appartement**, **Ladenstraße** (eigene Betriebe nach Standort gruppiert, mit Miete, Prognose, Auslastung, Zufriedenheit, Personal) und **Lager** (Handelsware mit Menge und Einkaufswert), darunter Stadtpuls, Wochenprojekt, Letzte Abrechnung und Fortschritt.
- **Gestaltung:** schlichter, klarer Sim-Companies-Stil: weiße Flächen mit dünnen Rahmen, keine Schatten oder Verläufe, Zahlen rechtsbündig/tabellarisch, ein Akzent (`#1f5c3f`) nur für Aktionen und Markierungen. Die Ladenstraße ist das einzige gestalterische Merkmal: Betriebe stehen als Einheiten mit grüner Schildkante an ihrem Standort. Mobil einspaltig ohne Überlauf (390 px).
- **Fähigkeiten:** `stats` (Verkauf, Handwerk, Logistik, Finanzen; 1–10, Start 1) und `training` (0–5, 6 Punkte je Fähigkeitspunkt). Wirkung je Punkt über 1: 2 %.
  - Verkauf: `Anziehung += 0.02 × (Verkauf − 1)` (erhöht Nachfrage und Zufriedenheit).
  - Logistik: `Kapazität ×= 1 + 0.02 × (Logistik − 1)`.
  - Handwerk: Faktor `1 − 0.02 × (Handwerk − 1)` auf Aufmachung und Umbau (zusätzlich zu Werkzeugen).
  - Finanzen: Faktor `1 − 0.02 × (Finanzen − 1)` auf Miete, Löhne und Unterhalt.
- **Eigene Firmenarbeit** (`workInCompany`): braucht mindestens einen Betrieb, kostet 1 Fokus, gibt +4 XP und je +2 Training auf Verkauf und Logistik, zählt `companyShifts` und setzt `lastWork` für die Rückmeldung in der Zentrale.
- **Appartement:** `apartment.level` (1–3, Ausbau 400 €/900 €, Plätze 2/3/4) und `apartment.staff` (Name, Fähigkeit, Stufe). Personalstufen: Aushilfe (50 €, 12 €/Tag, +1 Training/Tag), Trainer:in (140 €, 26 €/Tag, +2), Profi-Coach (320 €, 44 €/Tag, +3). Beim Tagesabschluss wird der Lohn von Umsatz/Gewinn abgezogen und das Training ausgeführt; Aufstiege stehen in `DayReport.statGains`, Löhne in `DayReport.apartmentWages`. Offline-Tage trainieren weiter und kosten Lohn.
- **Datenhaltung:** Alle neuen Felder liegen im JSONB-Spielstand (`players.state`), keine neue Tabelle oder Migration nötig. `normalizeState` ergänzt alte Spielstände mit Startwerten und begrenzt fehlerhafte Werte (Fähigkeiten 1–10, Training 0–5, Appartement-Stufe 1–3, ungültiges Personal wird verworfen).

## 6c. Navigation (Runde 10)

- **Haupt-Tabs unten:** fünf feste Tabs in einer festen Leiste am unteren Rand – Zentrale, Geschäfte, Personal, Freelancer, Markt. Aktiver Tab mit grüner Oberkante und dunkler Schrift; Zähler für Betriebe, offene Trainingspunkte und Spieler klein darunter.
- **Unter-Tabs:** direkt über dem Inhalt, horizontal scrollbar, aktiver Unter-Tab mit grüner Unterkante. Sie wechseln mit dem Haupt-Tab: Zentrale (Start, HQ, Ladenstraße, Lager), Geschäfte (Verkauf, Produktion), Personal (Personal & Stats, Appartements, Werkzeuge), Freelancer (Aufträge, Firmenarbeit), Markt (Weltmarkt, Spieler, Admin).
- **Header-Menü:** Knopf „Menü“ klappt ein Panel unter dem Header aus. Es zeigt alle Kategorien; ein Klick auf eine Kategorie klappt ihre Unterkategorien als Schaltflächen auf. Ein Klick auf eine Unterkategorie öffnet die Seite und schließt das Menü.
- **Zentrale als Kachel-Seite:** sechs Kacheln (Figur, Appartement, HQ, Geschäfte, Lager, Weltmarkt) mit Label, Titel, Kurzinfo und Linktext. Klick öffnet die passende Seite: Figur → Freelancer, Appartement → Personal & Stats, HQ → Übersicht, Geschäfte → Verkauf, Lager → Lager, Weltmarkt → Markt.
- **Seiten:** `HomeStart` (Kacheln, Erste Schritte, Nächster Schritt, So geht's los mit Tutorial- und Enzyklopädie-Knopf), `HqOverview` (Übersicht mit Stadtpuls, Wochenprojekt, Letzter Abrechnung, Fortschritt, Firmenarbeit), `StreetPage`, `WarehousePage`, `ApartmentStaffPage` (mit Knopf „Appartements kaufen“), `ApartmentsPage` (Stufen 1–3 als Karten, Kauf über `upgradeApartment`), `CompanyWorkPage`. „Läden“ heißt jetzt „Geschäfte“; Verkauf und Produktion sind getrennte Unter-Tabs.
- **Kompatibilität:** `src/navigation.ts` bildet alte `Tab`-Ziele auf neue Tabs ab (`overview` → home/start, `shops` → business/sales, `jobs` → freelance/jobs, `character` → team/tools, `welt` → market/worldmarket). Engine, Datenbank und Migrationen bleiben unverändert.
- **Gestaltung:** schlicht wie bisher, keine neuen Farben oder Schatten, feste untere Leiste mit weißem Hintergrund und dünner Kante, Kacheln und Appartement-Karten mit dünnem Rahmen. Mobil 390 px: fünf Tabs passen nebeneinander, Kacheln zweispaltig, Menü volle Breite, kein Überlauf.

## 6d. Runde 12: Filialleitung, NPC-Stadtleben, Auftragsbörse

**D1 Filialleitung (`src/game/engine.ts`, `src/components/BranchPanel.tsx`):**
- Nur der zweite und dritte Betrieb kann eine Filialleitung bekommen (`hireBranchManager`; scheitert beim ersten Betrieb mit deutschem Fehler). Profile in `BRANCH_MANAGERS`: Sparsame Leitung (Einstellung 180 €, Lohn 34 €/Tag, Miete/Unterhalt/Personallöhne −10 %, Anziehung −0,05), Verkaufstalent (220 €, 42 €/Tag, Anziehung +0,08, Kosten +10 %), Organisationstalent (200 €, 38 €/Tag, Kapazität +12 %, Lagerbudget × 0,9 durch Reserve).
- Leitplanken (`updateBranch`): `priceLevel` 80–120 % (Preis = Tipp-Preis × Faktor, auf 5 Cent), `products` 1–3 Produkte, `stockBudget` 20–400 €/Tag. Die Filiale führt das Sortiment selbst: `setPrice`/`applyPriceMultiplier`/`setOwnerWorks` sind gesperrt, bei Filialen ist `ownerWorks` immer `false`. `moveShop` leitet die Preise neu ab.
- `simulateShopDay`: Filialen sind immer besetzt (`unstaffed = false`), kosten keinen Fokus, zahlen `managerWage`; das Lagerbudget kappt die Ware (`budgetLimited`, `cogs <= stockBudget`). `lostUnits` zählt liegen gebliebene Verkäufe.
- Ausnahme-Karten: `endDayWithReport` erzeugt 1 Karte pro Tag (an jedem dritten Tag 2), höchstens 4 offen je Filiale. Drei Arten: Lieferung ausgefallen, Personal krank, Konkurrenzaktion; je zwei Optionen: sofort bezahlen (`cost`) oder Tageswirkung (`effect` auf Anziehung/Kapazität) für den nächsten Tagesabschluss. `resolveBranchCard`; `oneDay` wird beim nächsten Tagesabschluss verbraucht. `fireBranchManager` löscht Leitung und Karten des Betriebs.
- Alte Spielstände: `normalizeState` ergänzt `branchCards: []`, `manager: null` und prüft Leitung/Karten (ungültige Profile werden verworfen).

**E1 NPC-Konkurrenz (`src/game/npcs.ts`, Admin-UI in `src/components/WeltPanel.tsx`):**
- `DEFAULT_NPCS`: Bäckerei Krümel (Wohnviertel, Gebäck, 2,80 €), Café am Eck (Campus, Kaffee, 3,60 €), Hafenkiosk (Hafen, Sandwich, 5,90 €). Standorte außerhalb der Balance-Teststandorte. `NPC_RULES`: Toleranz ±15 %, max. 3 Läden, Preis mindestens EK × 1,02, Aktion −10 % für 3 Tage, Woche = `floor((day − 1) / 7)`.
- `npcEffectivePrice`: Aktionspreis des ersten aktiven NPCs der Woche (rotierend), nie unter Einkaufspreis. `npcDemandFactor`: nur für `shop.type === 'shop'`; Verhältnis Preis/NPC-Preis innerhalb ±15 % → 1, darüber linear auf 0,75, darunter bis 1,06. `npcPriceRelation` liefert Text für die Anzeige.
- Überlauf-Auftrag: `npcOverflowJobForDay` nur mit festem Laden, an geraden Spieltagen, Lohn = 6 × EK × 1,8 (5 Cent), 10 XP, 1 Fokus, sicher; `doNpcJob` höchstens einmal je Spieltag (`lastNpcJob.day`).
- Admin: `PUT /api/admin/npcs {npcs}` prüft mit `parseNpcConfig` (deutsche Fehler) und speichert in `world_state.npc_config`. `WorldRepo.getNpcConfig/setNpcConfig`; `server/app.ts` setzt `state.npcs` bei jedem Laden/Aktion von Spielern und Bots aus `currentNpcs`; `WorldSnapshot.npcs` versorgt die Oberfläche. `normalizeNpcConfig` fällt bei kaputten Werten auf die Standardvorlage zurück.

**E2 Auftragsbörse (`src/game/orders.ts`, `OrderService` in `server/marketService.ts`, `src/components/OrderBoardPanel.tsx`):**
- Vorlagen `ORDER_TEMPLATES`: Kaffee 20/76 €, Gebäck 20/56 €, Sandwiches 15/84 €. `ORDER_RULES`: Gebühr 5 % (auf den Lohn, nicht auf die Gebühr), 1 eigener Auftrag/Tag, 2 Annahmen/Tag, Frist bis Ende des nächsten Welt-Tags, Lohnband ±15 % um den Referenzpreis (`validateOrderReward` dient als Prüfung der Vorlagen).
- `postOrder`: prüft Tageslimit, zieht `reward + fee` von der Kasse ab, legt die Zeile mit `due_world_day = worldDay + 1` an (Transaktion). `deliverOrder`: erst `expireOverdue`, dann Transaktion mit `for update`; eigener Auftrag und Tageslimit werden abgelehnt, Ware muss im Handelslager liegen; Ware geht an den Einsteller, Lohn an den Lieferanten, Lieferung wird protokolliert. NPC-IDs `npc:<worldDay>:<templateId>` werden aus dem Welt-Tag erzeugt und nicht gespeichert; bei leerer Börse zeigt `buildOrderBoardView` zwei NPC-Aufträge (`npcOrdersForDay`, rotierend nach Welt-Tag). `expireOverdue`: offene Aufträge mit `due_world_day < worldDay` werden `expired`, der Lohn geht zurück auf die Kasse des Einstellers, die Gebühr bleibt.
- Routen: `GET /api/orders`, `POST /api/orders {templateId}` (201, `{state, stock, board}`), `POST /api/orders/:id/deliver` (200, `{state, stock, board, delivered}`).

## 7. Tests und CI

- `server/helpers.test.ts`: frische PGlite-Datenbank (`memory://`) je Test, Migrationen, `createApp`, `listen(0)`, echte `fetch`-Aufrufe; Spieltag, Bots über mehrere Tage, Markthandel, Admin, Neustart mit Datei-Datenbank in Temp-Ordner.
- `src/App.test.tsx`: echte Oberfläche im jsdom, relative `/api`-Aufrufe auf den Testserver umgeleitet; Start, Spieltag, Live-Vorschau, Werkzeug, Zentrale mit Firmenarbeit, Appartement-Personal und Appartement-Kauf, Markt-Bereich mit Admin/Marktkauf, Navigation mit Haupt-Tabs, Unter-Tabs, Header-Menü und Kacheln, Sitzung fortsetzen.
- `src/game/*.test.ts`: Engine-, Balance- und Runden-Tests (reine Funktionen, weiter gültig), `home.test.ts` für Fähigkeiten, Firmenarbeit, Appartement und alte Spielstände, `round12.test.ts` für Filialleitung, NPC-Regeln, Überlauf-Auftrag und Börsenregeln. Insgesamt 140 Tests.
- `server/helpers.test.ts`: zusätzlich Firmenarbeit und Appartement-Personal, Filialleitung, Admin-NPC-Vorlage und den kompletten Börsenablauf (Gebühr, Lieferung, Tageslimits, NPC-Ersatz, Ablauf mit Rückzahlung) über echte HTTP-Aufrufe inkl. Prüfung in der Datenbank.
- `src/App.test.tsx`: zusätzlich Filialen (Leitung einstellen, Leitplanken), Auftragsbörse (NPC-Ersatz, eigener Auftrag) und NPC-Vorlagen-Editor im Admin-Bereich.
- CI: `screenshots.yml` baut, startet Server (PGDATA in `/tmp`) + `vite preview`, nimmt Screenshots inkl. Markt-Bereich und Mobilansichten auf. `lockfile.yml` hält das Lockfile aktuell.

## 8. Entscheidungen und Abweichungen

- Lokale Datenbank ist PGlite (eingebettetes PostgreSQL) statt einer separaten Postgres-Installation: kein Setup auf dem PC des Besitzers, gleiches SQL, ein Treiberwechsel auf `pg`/Supabase genügt.
- Einfache echte Anmeldung mit Name und Passwort (scrypt + Salt, Route `/api/auth/login`, Migration `002`). Kein E-Mail-Reset, kein Rate-Limit; Sitzung bleibt Token im Browser wie bisher, damit alte Sitzungen gültig bleiben.
- Admin-Zugang: Login mit Name und Passwort aus der Umgebung (`ADMIN_USER` / `ADMIN_PASSWORD`), beide Pflicht; ohne sie startet der Server nicht (`requireAdminCredentials` in `server/app.ts`). Kein Standardpasswort im Code oder in der Doku. Technischer Schlüssel `ADMIN_KEY` (Standard `ladenreich-admin`).
- Markt als eigene Ebene mit Handelslager; Betriebe behalten zunächst den festen Einkaufspreis. Die Auftragsbörse (Runde 12) nutzt dasselbe Handelslager für Lieferungen.
- Runde 12: NPC-Standardläden stehen bewusst nicht an den Balance-Teststandorten (Markt, Altstadt, Parkwiese, Einkaufsmeile), damit die Messwerte unverändert bleiben. Kramstände sind von der NPC-Konkurrenz ausgenommen. Die Filialleitung gilt nur für den zweiten und dritten Betrieb. Die Börse bietet nur feste Vorlagen, keinen Freitext.
- Browser-Spielstand (`ladenreich-save-v2`) wird nicht mehr verwendet; Server ist die einzige Quelle. Import/Export bleiben als Text über den Server erhalten.
