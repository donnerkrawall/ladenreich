# Fortschritt

## Runde 14 (Impeccable und Kontoblatt-Design, 20.12.2026)

- **Impeccable eingerichtet:** `npx impeccable install` legt Skill, Agenten und Hook unter `.github/` ab. Dazu kommen `PRODUCT.md` (Produktwahrheit), `DESIGN.md` mit `.impeccable/design.json` (Gestaltungssystem) und der Oberflächen-Brief `.impeccable/surfaces/src-app-tsx.md` mit der Richtung „Kontoblatt“ (vom Nutzerauftrag festgelegt, deshalb kein Zufallsentwurf).
- **Neues Erscheinungsbild:** Papierfläche statt Kartenstapel, Zeilen und Spalten mit dünnen Trennlinien, Zahlen mit gleicher Ziffernbreite. Familjen Grotesk (400–700) liegt selbst gehostet unter `public/fonts/`. Masthead mit Tag, Kasse, XP, Fokus und Werkzeugpunkten; flaches Register für die sechs Kacheln der Zentrale; Anmeldeseite als zweispaltiger Bogen mit drei Fakten. Eckige Knöpfe, Eingaben, Zettel und Dialoge (Flächen 0 px, Bedienelemente 2 px Radius), Menü-Zeichen als CSS-Striche, Erste Schritte ohne Haken-Zeichen, neues Favicon. Akzent bleibt `#1f5c3f`, Verlust `#9c3324`, Rahmen der Bedienelemente auf mindestens 3:1 Kontrast.
- **Unverändert:** alle Texte, Bezeichnungen, Aktionen, Datenbank, Spielzahlen und Tests; das Screenshot-Skript nutzt weiter dieselben Klassen und Rollen.
- **Geprüft:** `npm test` (144 Tests in 10 Dateien), `tsc --noEmit`, `npm run build` und `impeccable detect` (keine Funde) grün. In der Vorschau auf 1280 px und 390 px angesehen: Anmeldung, Zentrale, HQ, Aufträge, Geschäfte, Filialen, Werkzeuge, Appartements, Markt, Auftragsbörse, Enzyklopädie, Tutorial, Menü und Tagesbericht; kein waagerechter Überlauf. Screenshots werden über die CI neu erzeugt.

## Runde 13 (Übersicht, Enzyklopädie und Tutorial, 20.12.2026)

- **Kompakte Kopfzeile:** Die große Karte (Tag, Kasse, Level/XP, Fokus, Werkzeugpunkte) steht nur noch auf der Hauptseite (Zentrale → Start). Auf allen anderen Seiten zeigt eine schmale Zeile „Level X · Y % bis Level Z“ und „Kasse …“.
- **Enzyklopädie:** Der Kopfbereich öffnet ein Nachschlagewerk mit zehn Kapiteln (Überblick, Fokus & Punkte, Freelancer, Geschäfte, Filialen, Warenbörse, Auftragsbörse, Personal, Werkzeuge, Stadt). Alle Regeln und Zahlen stehen dort; die Panels verweisen über „Mehr in der Enzyklopädie“ auf das passende Kapitel (`src/components/Encyclopedia.tsx`).
- **Weniger Text in den Panels:** Alte Hilfeboxen („So funktioniert Ladenreich“, „So funktioniert Fokus“, „So funktioniert die Börse“, „Woher XP kommt“, „Deine erste Woche“) entfernt oder auf ein bis zwei Sätze gekürzt; lange Einleitungen in Filialen, Geschäften, Personal, Appartement, Rösterei, NPC-Läden und Marktplatz gekürzt.
- **Tutorial:** Kleines Pop-up beim Start („Tutorial machen“ / „Später“); „Tutorial machen“ öffnet vier kurze Schritte zu Freelancer, Punkte, Geschäfte und Warenbörse (`src/components/Tutorial.tsx`). „Fertig“ speichert `tutorialDone` über die neue Aktion `completeTutorial` auf dem Server; das Tutorial lässt sich jederzeit aus der Enzyklopädie neu starten. Alte Spielstände bekommen den Wert über `normalizeState` (false), neue über `createInitialState`.
- **Tests:** Neuer App-Test für Pop-up, Enzyklopädie, Tutorial-Ablauf und kompakte Kopfzeile; Engine-Test für `completeTutorial` und Normalisierung; 142 Tests, `tsc` und Build grün. Im Browser auf 1280 px und 390 px geprüft (Hauptseite, Freelancer, Enzyklopädie, Tutorial, kein waagerechter Überlauf).

## Runde 13 – Nachtrag (Zahlen aus data.ts, 20.12.2026)

- **Zahlen zentral:** Enzyklopädie (`Encyclopedia.tsx`) und Tutorial (`Tutorial.tsx`) bauen alle Spielzahlen jetzt aus den Konstanten in `src/game/data.ts` zusammen (Startkapital, Fokus, Regeneration, XP, Level-Schwellen, Geschäftskosten, Personal, Filial-Leitplanken, Auftragsvorlagen und -regeln, NPC-Regeln, Rösterei, Werkzeuge, Appartement, Stadtpuls). Neuer Test `src/components/helpTexts.test.ts` prüft die Texte gegen die Konstanten.
- **Fehlende Konstanten ergänzt:** `FOCUS_COST`, `SECOND_SHOP_LEVEL`, `THIRD_SHOP_LEVEL`, `BOT_BEHAVIOR_MAX`, `BOT_BUY_MARGIN`, `GOAL_JOB_TARGET`, `TOOL_POINTS_PER_LEVEL`, `TOOL_UNLOCK_COST`, `JOBS_PER_DAY`, `BRANCH.minProducts`. `engine.ts`, `market.ts` und `JobsPanel.tsx` nutzen sie ebenfalls, damit eine Balance-Änderung überall zieht.
- **Tests:** 144 Tests, `tsc` und Build grün. Das Screenshot-Skript überspringt das Tutorial-Pop-up neuer Spieler.

---

## Runde 12 – Nachtrag (Browserprüfung 1280 px und 390 px, 19.12.2026)

- **Geprüft:** Filialen, Auftragsbörse und NPC-Editor im Admin-Bereich im Browser auf Desktop (1280 px) und Handy (390 px); kein waagerechter Überlauf, Tabellen und Formulare passen.
- **Filialen:** Kopfzeile klarer („Zweiter/Dritter Betrieb · Standort · noch ohne Leitung“ bzw. „Filiale · Profil“), Einzahl „1 Karte offen“, Abschnitt „So führt die Filiale gerade“ mit Tipp-Preis; Ausnahme-Karten ohne doppelten Doppelpunkt („Kapazität −15 %“, „Kunden bleiben aus, Anziehung −0,06“). Tagesbericht erkennt Lagerbudget und Filialen und schlägt keine falsche Aushilfe mehr vor. Standard-Lagerbudget neuer Leitung 250 € (Kramstand 90 €), damit eine frisch eingestellte Leitung nicht sofort gebremst wird.
- **Auftragsbörse:** Frist als „heute / morgen / in X Tagen“ statt Welt-Tag-Nummer, Lager als „X Stück, gebraucht: Y“, eigener Auftrag ohne Liefern-Knopf („Nicht selbst annehmbar“), klare Hinweise bei erreichten Tageslimits, einfachere Regeln.
- **NPC-Editor:** „Gilt für alle Spieler“, „Ein bis drei Läden“, „Aktueller Preis 2,52 € (Aktion: −10 % bis Tag 3)“, Hinweis „Änderungen wirken erst nach Vorlage speichern“; Kurztext bekommt auf 390 px eine volle Zeile.
- **Tests:** App-Test an den neuen Hinweis angepasst; 140 Tests grün, `tsc` und Build grün.

---

## Runde 12 (Filialleitung D1, NPC-Stadtleben E1, Auftragsbörse E2)

- **D1 Filialleitung:** Zweiter und dritter Betrieb können eine Leitung bekommen (Profile **Sparsame Leitung**, **Verkaufstalent**, **Organisationstalent** mit Stärke/Schwäche, Einstellungsgebühr 180/220/200 €, Tageslohn 34/42/38 €). Drei Leitplanken: Preisniveau 80–120 % (Tipp-Preis mal Faktor), Sortiment bis 3 Produkte, Lagerbudget 20–400 €/Tag (kappt den Wareneinkauf). Filiale kostet keinen Fokus, ist immer besetzt, `ownerWorks` wird abgeschaltet, direkte Preiseingriffe sind gesperrt. Pro Tag 1–2 Ausnahme-Karten (Lieferung, Krankheit, Konkurrenz), max. 4 offen je Filiale; Entscheidung sofort bezahlen oder Tageswirkung für den nächsten Tagesabschluss. Code: `BRANCH`/`BRANCH_MANAGERS` in `data.ts`, `hireBranchManager`/`updateBranch`/`fireBranchManager`/`resolveBranchCard`/`branchPrices` in `engine.ts`, UI `BranchPanel.tsx` unter Geschäfte → Filialen. Karten und Leitung liegen in `state.branchCards`/`shop.manager` (JSONB), alte Spielstände werden über `normalizeState` ergänzt.
- **E1 NPC-Konkurrenz:** Standardvorlage mit drei benannten Läden (Bäckerei Krümel/Wohnviertel/Gebäck 2,80 €, Café am Eck/Campus/Kaffee 3,60 €, Hafenkiosk/Hafen/Sandwich 5,90 €), bewusst nicht an den Balance-Teststandorten. Regeln in `src/game/npcs.ts`: in festen Läden Nachfragefaktor nach Preisverhältnis (±15 % tolerant, teurer bis 0,75, günstiger bis 1,06), einmal pro Woche (Tage 1–3) −10 % Aktion eines rotierenden NPCs, nie unter Einkaufspreis; NPC-Preis mindestens Einkaufspreis × 1,02. Sichtbarer Preisvergleich im Verkauf („Stadtleben: NPC-Läden“); Überlauf-Auftrag an geraden Tagen (nur mit festem Laden, 1 Fokus, sicher, 10 XP, max. 1/Tag) in `JobsPanel.tsx`. Admin-Vorlage in `world_state.npc_config` (Migration `003_orders_npcs.sql`), `PUT /api/admin/npcs` mit strenger Prüfung und deutschen Fehlern, Editor im Admin-UI (`WeltPanel.tsx`, max. 3 Läden, Standardvorlage). Neue Vorlage wird bei jedem Laden/Zug der Spieler und Bots in `state.npcs` gesetzt.
- **E2 Spieler-Auftragsbörse:** Feste Vorlagen (20 Kaffee/76 €, 20 Gebäck/56 €, 15 Sandwiches/84 €), 5 % Einstellgebühr als Geldsenke, Lohn sofort in Treuhand, keine Gebühr auf den Lohn. Pro Tag 1 eigener Auftrag und 2 Annahmen; eigener Auftrag nicht selbst annehmbar; Lieferung nur aus dem Handelslager (Server-Transaktion). Frist bis Ende des nächsten Welt-Tags; Ablauf erstattet den Lohn, die Gebühr bleibt; gelieferte Ware geht an den Einsteller. Leere Börse → zwei NPC-Ersatzaufträge pro Welt-Tag (Stadtküche, Bäckerei Krümel, Büroteam; rotierend nach Welt-Tag). Migration `003_orders_npcs.sql` (`order_board`, `order_deliveries`), Regeln in `src/game/orders.ts`, `OrderService` in `server/marketService.ts`, Routen `GET/POST /api/orders`, `POST /api/orders/:id/deliver`, UI `OrderBoardPanel.tsx` unter Markt → Auftragsbörse.
- **Oberfläche:** Neue Unter-Tabs „Filialen“ (Geschäfte) und „Auftragsbörse“ (Markt) in `src/navigation.ts`; `App.tsx` bindet `BranchPanel`/`OrderBoardPanel` ein und ergänzt die Hilfe; `ShopsPanel.tsx` zeigt Filial-Hinweis und NPC-Vergleich; `JobsPanel.tsx` zeigt den Überlauf-Auftrag; `WeltPanel.tsx` enthält den NPC-Vorlagen-Editor. Design schlicht mit vorhandenen Klassen, Akzent `#1f5c3f`.
- **Tests:** 140 Tests (neu `src/game/round12.test.ts` mit 14 Tests zu D1/E1/E2-Regeln und Normalisierung; Server-Tests für Filialleitung über HTTP, Admin-NPC-Vorlage und den kompletten E2-Ablauf inkl. Tageslimits und Ablauf/Erstattung; App-Test für Filialen, Auftragsbörse und NPC-Editor, Navigationstest um neue Unter-Tabs erweitert). Bestehende 122 Tests bleiben unverändert grün. `tsc` und Build grün.

---

## Runde 11 (Ideen A/B geprüft und in IDEEN.md markiert)

- `IDEEN.md` im Repo nachgetragen (Ursprung: Chat „Neue Ideen für Sim Game“, 15 Ideen) und mit geprüftem Status versehen: alle sechs A/B-Ideen sind **erledigt** (A1, A2, A3, A4, B1, B2; Runde 2/3), jeweils mit Datum 18.12.2026, Code-Stellen und ehrlichen Abweichungen.
- Geprüft gegen den Code: Live-Vorschau (Preis, Umbau, eigene Schicht; drei Kennzahlen), Kundenarten/Kundenstimmen/Kundenblick, Umbau-Projekte mit Vorher/Nachher und Amortisation, Feierabendbericht mit Gelaufen/Bremse/Morgen, Fokus-Auftragsbrett mit sicher/riskant, Kontaktkarten.
- Keine Engine- oder Datenbankänderung nötig; A/B waren bereits umgesetzt. C3, D1, E1 und E2 bleiben offen; C1, D2 und D4 sind nur in der bestehenden vereinfachten Fassung erledigt.

---

## Runde 10 (Navigation: 5 Haupt-Tabs, Unter-Tabs, Header-Menü, Kacheln)

- **Neue Navigation** in `src/navigation.ts`: fünf feste Haupt-Tabs unten – **Zentrale** (Start, HQ, Ladenstraße, Lager), **Geschäfte** (Verkauf, Produktion), **Personal** (Personal & Stats, Appartements, Werkzeuge), **Freelancer** (Aufträge, Firmenarbeit), **Markt** (Weltmarkt, Spieler, Admin). Die Unter-Tabs wechseln je nach Haupt-Tab und stehen horizontal scrollbar über dem Inhalt.
- **Header-Menü:** Knopf „Menü“ klappt ein Panel mit allen Kategorien aus; ein Klick auf eine Kategorie zeigt ihre Unterkategorien, ein Klick auf eine Unterkategorie öffnet die Seite und schließt das Menü.
- **Zentrale als Kachel-Seite:** Figur (öffnet Freelancer), Appartement (öffnet Personal & Stats), HQ (öffnet Übersicht), Geschäfte (öffnet Verkauf und Produktion), Lager (öffnet Lager), Weltmarkt (öffnet Markt).
- **Seiten:** `HomeStart`, `HqOverview` (Übersicht mit Stadtpuls, Wochenprojekt, Letzter Abrechnung, Fortschritt), `StreetPage`, `WarehousePage`, `ApartmentStaffPage` (mit Link „Appartements kaufen“), `ApartmentsPage` (Stufen 1–3 kaufen über `upgradeApartment`), `CompanyWorkPage` (Firmenarbeit). „Läden“ heißt jetzt „Geschäfte“; `ShopsPanel` zeigt je Unter-Tab nur Verkauf oder Produktion (Rösterei), `WeltPanel` nur Weltmarkt, Spieler oder Admin.
- **Kompatibilität:** Alte `Tab`-Ziele (`overview`, `shops`, `jobs`, `character`, `welt`) werden über `targetFor` auf die neuen Tabs abgebildet; Modals, Onboarding und bestehende Komponenten bleiben unverändert nutzbar. Keine Änderung an Engine, Datenbank oder Migrationen.
- **Oberfläche:** `src/App.tsx` neu strukturiert, `src/styles.css` um `.main-tabs`, `.subtabs`, `.menu-*`, `.site-tiles`, `.apartment-*` erweitert (schlicht, Akzent `#1f5c3f`, mobil 390 px, feste untere Leiste). `scripts/screenshots.mjs` nutzt die neuen Tabs.
- **Tests:** 122 Tests (neu: Navigation mit 5 Haupt-Tabs, wechselnden Unter-Tabs, Header-Menü, Kacheln und Appartement-Kauf; bestehende Oberflächentests auf die neue Navigation umgestellt). `tsc` und Build grün.

---

## Runde 9 (Zentrale, Fähigkeiten, Appartement)

- **Zentrale als Homepage** (Tab heißt jetzt „Zentrale“ statt „Übersicht“): Firmenzentrale (HQ) mit Prognose, Betrieben, Level, Gewinn und Firmenarbeit; Ladenstraße mit eigenen Betrieben gruppiert nach Standort (Miete, Prognose, Auslastung, Zufriedenheit, Personal); Lager mit Handelsware, Menge und Einkaufswert; Appartement mit Spieler, Fähigkeiten, Training, Personal und Ausbau. Darunter weiterhin Erste Schritte, Stadtpuls, Wochenprojekt, Letzte Abrechnung und Fortschritt.
- **Fähigkeiten** (`sales`, `craft`, `logistics`, `finance`; 1–10, Start 1, 6 Trainingspunkte je Punkt): Verkauf +2 % Nachfrage/Zufriedenheit, Logistik +2 % Kapazität, Handwerk −2 % Aufmachung/Umbau, Finanzen −2 % Miete/Löhne/Unterhalt (je Punkt über 1). Wirken in `simulateShopDay`, `shopCapacity`, `shopAppeal`, `decorUpgradeCost`, `upgradeCostFor`.
- **Eigene Arbeit im Unternehmen** (`workInCompany`): braucht einen Betrieb und 1 Fokus, gibt +4 XP und je +2 Training auf Verkauf und Logistik, zählt `companyShifts`; Ergebnis steht als `lastWork` in der Zentrale.
- **Appartement** (`apartment.level` 1–3, `apartment.staff`): Personal einstellen/entlassen, Stufe 3 mit 4 Plätzen, Ausbau 400 €/900 €. Personal trainiert nach jedem Tagesabschluss (1/2/3 Punkte je Stufe), Lohn 12/26/44 € wird vom Tagesgewinn abgezogen (`report.apartmentWages`, `report.statGains`).
- **Datenbank:** Alles liegt im bestehenden JSONB-Spielstand (`players.state`), keine neue Tabelle nötig; `normalizeState` ergänzt alte Spielstände mit Startwerten und begrenzt kaputte Werte. Server speichert über die bestehende Aktion `POST /api/player/action`.
- **Oberfläche:** `src/components/Dashboard.tsx` neu gebaut (Zentrale), `src/components/SkillsPanel.tsx` zeigt Fähigkeiten, `src/App.tsx` Tab „Zentrale“ und Hilfe ergänzt, `src/styles.css` um `.site-*`, `.street-*`, `.stat-list`, `.stock-table` usw. erweitert (schlicht, Akzent `#1f5c3f`, mobil 390 px). `scripts/screenshots.mjs` nutzt „Zentrale“ und zeigt Appartement-Personal im Beispielstand.
- **Tests:** 121 Tests (neu `src/game/home.test.ts` mit 15 Tests; Server-Test für Firmenarbeit/Appartement über HTTP + DB; Oberflächentest für Zentrale, Firmenarbeit, Einstellen und Entlassen). `tsc` und Build grün.

---

## Runde 8 (Admin-Zugang nur aus der Umgebung)

- Kein Standard-Adminpasswort mehr im Code oder in der Doku. `ADMIN_USER` und `ADMIN_PASSWORD` müssen gesetzt sein, sonst bricht der Serverstart mit klarer Meldung ab (`requireAdminCredentials` in `server/app.ts`, geprüft in `server/index.ts`).
- Admin-Name im Welt-Tab nicht mehr vorbelegt; die Doku nennt keine Beispiel-Zugangsdaten mehr.
- Tests setzen eigene Testwerte über `createApp` (`adminUser`, `adminPassword`); `requireAdminCredentials` wird ohne und mit Umgebung geprüft. `scripts/screenshots.mjs` verlangt `ADMIN_USER` und `ADMIN_PASSWORD`; der Screenshots-Workflow erzeugt pro Lauf zufällige Werte.
- README: Schnellstart mit Pflicht-Umgebungsvariablen (bash und PowerShell), Tabelle aller Umgebungsvariablen.

---

## Runde 7 (Admin-Login)

- Admin-Anmeldung mit Name und Passwort aus der Umgebung (`ADMIN_USER` und `ADMIN_PASSWORD`; in Runde 8 zur Pflicht gemacht und ohne Standardwerte). Route `POST /api/admin/login` prüft in konstanter Zeit (`safeEqual` in `server/auth.ts`) und liefert das Admin-Token; die Admin-API nimmt weiterhin auch `x-admin-key`.
- Admin-Panel im Welt-Tab: Felder „Admin-Name“ und „Admin-Passwort“ statt des Schlüsselfelds. `scripts/screenshots.mjs` nutzt die neuen Felder.
- Tests: Server-Test für Admin-Login (falscher Name, falsches Passwort, richtiger Zugang, Token nutzt Bot-Steuerung) und Oberflächentest (falsches Passwort zeigt Fehler, richtiger Admin-Zugang öffnet das Panel). 104 Tests bestanden, `tsc` grün.

---

## Runde 6 (Anmeldung mit Passwort)

### Auftrag

Einfache echte Anmeldung mit Passwort für Spieler, damit niemand fremde Namen übernehmen kann. Bestehende Sitzung und alle Tests sollen weiter funktionieren.

### Was fertig ist

- Migration `server/db/migrations/002_player_password.sql` ergänzt `players.password_hash` (nullable; Bots und alte Konten haben `null`).
- `server/auth.ts`: `hashPassword` / `verifyPassword` mit scrypt und zufälligem Salt je Konto, Prüfung mit `timingSafeEqual`, Passwortregel 4–100 Zeichen, Dummy-Hash gegen Zeitunterschiede bei unbekanntem Namen.
- Routen in `server/app.ts`: `POST /api/players {name, password}` verlangt jetzt ein Passwort; `POST /api/auth/login {name, password}` meldet an (falsch → 401 „Name oder Passwort ist falsch.“, Bots abgelehnt); `POST /api/player/password` ändert das Passwort (bei alten Konten ohne Passwort ohne altes Passwort). Der alte Token bleibt gültig, bestehende Sitzungen in `localStorage` funktionieren weiter.
- Startbildschirm in `src/App.tsx`: Umschalter „Neues Konto“ / „Anmelden“, Felder Name und Passwort, Knopf „Spiel starten“ bzw. „Anmelden“; im Footer „Abmelden“ (löscht die Sitzung im Browser).
- Tests: `server/helpers.test.ts` um Anmeldung (Hash nicht im Klartext, falsches Passwort, unbekannter Name, Bot-Login, alter Token, Login nach Spielzug, Passwort ändern) und Altkonto ohne Passwort erweitert; `src/App.test.tsx` um Anmeldung mit falschem und richtigem Passwort und Abmelden. **104 Tests bestanden**, `tsc` grün.
- Doku: README, dieses Dokument, `docs/DESIGN-DOKUMENT.md`, `docs/BETRIEB.md`, `agent.md`.

### Was ehrlich offen ist

- Kein E-Mail-Reset und kein Rate-Limit gegen Passwortraten. Für öffentlichen Betrieb mit echten Spielern wäre das der nächste Schritt.

---

## Runde 5 (MMO-Umbau) – v0.4, aufgebaut auf v0.3

### Auftrag

Alles als MMO mit Server und Datenbank bauen, 5 steuerbare Bots, lokale Datenbank mit Migrationen und Wechselmöglichkeit auf Postgres/Supabase, realitätsnahe Tests, lokal und in der Cloud startbar, schlichtes Design, Doku.

### Was fertig ist

**Server und Datenbank**
- Node-HTTP-Server in `server/` (kein Framework): `app.ts` mit allen Routen, `index.ts` liefert auch den gebauten Client (`dist/`) aus.
- Datenbank-Schnittstelle `server/db/db.ts` mit zwei Treibern: **PGlite** (PostgreSQL als WASM, lokal eingebettet in `.data/pglite`, in Tests `memory://`) und **`pg`** (jede echte Postgres-Instanz, z. B. Supabase). Umschalten nur über `DATABASE_URL`, kein Code-Umbau.
- Migrationen `server/db/migrations/001_init.sql` + Runner `migrate.ts` (Transaktion je Migration, `schema_migrations`, wiederholbar). `npm run db:migrate`, automatisch beim Serverstart.
- Schema: `players` (Spieler/Bots, `state` JSONB + Spiegelspalten cash/day/level, `stock`), `bot_configs`, `market_listings`, `market_trades`, `action_log`, `world_state` (Weltuhr + Tick), `schema_migrations`.
- Datenzugriff getrennt in `server/db/repos.ts` (nur SQL). Spiellogik bleibt rein in `src/game/`.

**Browser ist nur Anzeige**
- `src/api.ts` als schmaler Client. `src/App.tsx` hält keine Spiellogik mehr: jede Aktion ist ein benannter Befehl (`src/game/actions.ts`, 24 Aktionen) an `POST /api/player/action`. Alle Bausteine (Dashboard, ShopsPanel, JobsPanel, SkillsPanel) schicken Befehle statt lokaler Mutationen.
- Startbildschirm mit Spielername; Sitzung (`playerId` + Token) im Browser gespeichert, Server setzt sie fort. Export/Import/Neustart laufen über den Server. Alte lokale Spielstände werden nicht mehr gelesen (bewusst, Server ist jetzt die Quelle).

**5 Bots**
- `server/bots.ts`, Profile in `BOT_SEEDS`: Mara Kessler, Tobias Brandt, Yusuf Demir, Lena Hoffmann, Piet Sanders. Start wie ein Mensch (300 €, Level 1), gleiche Engine-Funktionen.
- Verhalten je Tick (alle 5 s): Aufträge (riskant bei hohem Arbeitsfleiß), Kramstand/Laden eröffnen, Preise an Tipp-Preis × Verhalten setzen und Konkurrenz am selben Standort knapp unterbieten, Personal/Aufmachung/Umbau, einmal pro Spieltag Handelsware produzieren und anbieten, günstige Angebote anderer Spieler kaufen.
- Weltuhr (`world_state.clock_offset_ms`): Admin kann Tage vorspulen; Bots holen ihre verpassten Tage per Engine-Offline nach.
- Steuerung vorbereitet und nutzbar: `PATCH /api/admin/bots/:id` (enabled, behavior, cash), `POST /api/admin/bots/:id/action` (work, openShop, price, market), `POST /api/admin/tick`, `POST /api/admin/advance`; Admin-Schlüssel per Header `x-admin-key` (Env `ADMIN_KEY`, Standard `ladenreich-admin`).

**Spielermarkt (wirtschaftliches PvP)**
- `src/game/market.ts` (Regeln, reine Funktionen), `server/marketService.ts` (atomare Käufe in Datenbank-Transaktionen).
- Spieler und Bots haben ein Handelslager (`players.stock`). Anbieten, kaufen (einzeln/alles), zurückziehen. Bots reagieren auf Preise (Kaufgrenze abhängig von Handelsfreude, unterbieten Angebote).
- Jeder Kauf protokolliert (`market_trades`), Anzeige „Letzte Geschäfte“.

**Welt-Tab im Browser**
- Spielerliste (Mensch/Bot, Level, Tag, Betriebe, Kasse), Marktplatz mit Angeboten nach Produkt gruppiert, Handelslager, Formular „Ware anbieten“, letzte Geschäfte, Admin-Panel (Schlüssel eingeben, Bot listen, Aktiv-Häkchen, Kasse setzen, drei Verhaltensregler, vier Aktionsknöpfe, „Bots handeln lassen“, 1/3 Tag vorspulen).
- Schlichtes Design mit vorhandenen Klassen und wenigen neuen (`welt-row`, `welt-input`, `welt-form`), eine Akzentfarbe, kein neues Muster.

**Tests (realitätsnah)**
- `server/helpers.test.ts` (6 Tests): pro Test frische PGlite-Datenbank im Speicher + echte Migrationen + echter HTTP-Server auf freiem Port + echte `fetch`-Aufrufe. Abgedeckt: Seed von 5 Bots, kompletter Spieltag über HTTP, Bots spielen mehrere Tage (Aufträge, Betriebe, Angebote, Geschäfte), Markthandel Spieler↔Bots (kaufen, einstellen, Bot kauft, zurückziehen, Fehlerfälle), Admin-Steuerung (pausieren, Kasse, Verhalten, Aktionen), **Neustart-Test** mit Datei-Datenbank (Server und DB schließen, neu öffnen, Spieler/Bots/Markt/Protokoll erhalten).
- `src/App.test.tsx` (7 Tests): echte Oberfläche im jsdom gegen echten Server mit echter Datenbank – Start, Aufträge, Betrieb eröffnen, Tag abschließen, Live-Vorschau übernehmen, Werkzeug freischalten, Welt-Tab mit Admin-Anmeldung und Marktkauf, Sitzung fortsetzen.
- 101 Tests bestanden; `npx tsc --noEmit` und `npm run build` bestanden.
- Zwei echte Fehler, die die Tests gefunden haben: PGlite legte fehlende Elternordner nicht an; ein Komplettkauf löschte das Angebot vor dem Handels-Eintrag (Fremdschlüssel) – behoben (`listing_id` wird bei Komplettverkauf `null`).

**CI und lokal starten**
- `scripts/dev.mjs` startet Server (8787) und Vite (3000, `/api`-Proxy) mit `npm run dev`. `npm start` liefert die gebaute App auf 8787 aus. `npm run db:migrate`, `npm run server`, `npm run dev:web`.
- Screenshots-Workflow startet jetzt Server + Datenbank vor der Vorschau und nimmt zusätzlich den Welt-Tab auf (Desktop + mobil); `scripts/screenshots.mjs` legt den Spieler an und nutzt den echten Import.
- In der Cloud-Vorschau geprüft: Startbildschirm, Spielstart, Welt-Tab mit 5 Bots (4 hatten nach wenigen Ticks Kramstände eröffnet), Admin-Anmeldung, „1 Tag vorspulen“ (Bots Tag 2, alle 5 mit Betrieb), kein Überlauf bei 500 px Breite.

### Was ehrlich offen ist

- Echte Mitspieler: Anmeldung ist Name + Token, kein Passwort/Login. Für echte Spieler später Auth (z. B. Supabase Auth) ergänzen.
- Bot-Feintuning: Bots geben ihr Geld schnell für Personal/Aufmachung aus (Kasse zeitweise nahe 0, ein Bot kurzzeitig negativ). Das ist Regelverhalten, sollte aber beobachtet und mit Verhaltensreglern nachjustiert werden.
- Bots bauen noch keine Rösterei und nutzen keine Kontaktkarten; sie spielen den Kern (Aufträge, Betriebe, Preise, Markt).
- Der Markt ist zusätzliches Einkommen/Spekulation; Waren aus dem Handelslager fließen noch nicht in die Betriebe ein (Einkauf der Betriebe bleibt beim festen Einkaufspreis).
- Spielstand-Import überschreibt nur den GameState, nicht das Handelslager.
- Offen aus Runde 4: zweites Werkzeug für Logistik und Finanzen, drittes Werkzeug je Zweig, Meisterwege ab Level 4, D1 Filialleitung, E1 NPC-Konkurrenz, Lieferketten.
- Kein Rate-Limit, keine Transaktionssperre über Postgres-Advisory-Locks; parallele Käufe desselben Spielers sind fachlich geschützt (Guthabenprüfung in der Transaktion), aber nicht gegen doppeltes gleichzeitiges Absenden im Browser optimiert.

### Wie man es startet und testet

Siehe README: `npm install`, `npm run db:migrate`, `npm run dev`, Browser auf http://localhost:3000. Tests: `npm test` (104 Tests, frische Datenbank je Testdatei). Admin-Schlüssel lokal: `ladenreich-admin`; Admin-Login nur über `ADMIN_USER` und `ADMIN_PASSWORD` aus der Umgebung.

---

## Runde 4 (16./17.12.2026, Nacht) – v0.3 mit Rösterei und weiteren Werkzeugen

- D2 Rösterei (ab Level 4, 750 €, Tassen, Qualität/Röstung, Ersparnis + Anziehung), Preisblick (Marge pro Stück), Werkzeugkiste (10 % Extra-Rabatt mit Sauberer Aufbau), Hinweis bei unrentablem Umbau-Projekt.
- 92 Tests, CI grün, Screenshots 8 PNG.

## Runde 3 (16.12.2026, Nacht) – v0.3

- A3 Sichtbarer Umbau, B2 Kontaktkarten, D3 Stadtpuls, D4 Wochenprojekt, Export/Import als Text. 81 Tests.

## Runde 2 (16.12.2026, Abend) – v0.2

- Schlichtes Design, A1 Live-Vorschau, B1 Auftragsbrett, C1/C2 Werkzeuge und XP, A4 Feierabendbericht, A2 Kundenarten/Kundenstimmen, Standortwechsel, Onboarding, Lockfile und Screenshots per CI. 68 Tests.

## Runde 1 (16.12.2026) – v0.1

- Spielbarer Prototyp: Engine, React-Oberfläche, 10 Standorte, 4 Produkte, Personal, Aufmachung, Umbau, Offline-Fortschritt, Speichern. 61 Tests.
