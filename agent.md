# Hinweise für Agenten

## Projekt

Ladenreich ist ein Browser-MMO-Wirtschaftsspiel: React 19, TypeScript 7, Vite 8, Vitest 5 im Browser; Node-Server (ohne Framework, `tsx`) mit PostgreSQL-Datenbank (lokal PGlite als WASM, gehostet `pg`/Supabase). Version 0.7 (Runde 12: Filialleitung D1, NPC-Stadtleben E1 mit Admin-Vorlage, Spieler-Auftragsbörse E2; davor Runde 11: IDEEN.md, Runde 10: Navigation mit 5 Haupt-Tabs, Runde 9: Zentrale, Fähigkeiten, Appartement; MMO-Umbau, Anmeldung, Admin-Login).

## Architektur in einem Satz

Der Browser (`src/App.tsx`, `src/components/*`, `src/api.ts`) zeigt nur an und schickt benannte Aktionen an den Server (`server/app.ts`); die Engine (`src/game/engine.ts`) rechnet auf dem Server; gespeichert wird über Repositories (`server/db/repos.ts`) in Postgres (`server/db/migrations/*.sql`).

## Regeln

- **Spiellogik bleibt rein in `src/game/`** (engine.ts, actions.ts, market.ts, npcs.ts, orders.ts, save.ts). Kein React, kein SQL, kein Node-spezifischer Code dort.
- **Kein SQL außerhalb von `server/db/`** (repos.ts, db.ts, migrate.ts) und `server/marketService.ts` (Transaktionen). Keine Spiellogik in Repositories.
- **Neue Spieleraktion:** Typ in `PlayerAction` (`src/game/actions.ts`) + Fall in `applyPlayerAction` + Aufrufstelle im Baustein über `act({type: ...})`. Keine lokale Zustandsänderung im Browser.
- **Neue DB-Felder/Tabellen:** neue Migration `server/db/migrations/003_...sql` (nächste freie Nummer, nie ältere ändern), dazu Passendes in `repos.ts`. Standardwerte für alte Spielstände in `normalizeState` (`src/game/save.ts`).
- **Alle Spielzahlen in `src/game/data.ts`** und Marktregeln in `MARKET` (`src/game/market.ts`).
- **Fehler auf Deutsch werfen**, der Server gibt `{error: message}` zurück, der Client zeigt sie als Toast.
- **Datenbankwechsel:** nur `DATABASE_URL` setzen. SQL muss auf PGlite und Postgres laufen (Standard-SQL, `$1`-Parameter, JSONB mit `::jsonb`, keine Extensions).
- **Bots** sind normale `players` mit `is_bot = true` und Eintrag in `bot_configs`. Sie nutzen dieselben Engine-Funktionen wie Menschen. Steuerung über `PATCH /api/admin/bots/:id` und `POST /api/admin/bots/:id/action` erweitern, nicht über Sonderwege in der Engine.
- **Admin-Zugriff**: Login `POST /api/admin/login {name, password}` (Env `ADMIN_USER`/`ADMIN_PASSWORD`, beide Pflicht; kein Standardpasswort im Code), Antwort `{token}`; danach wie bisher Header `x-admin-key` mit dem Token oder mit `ADMIN_KEY` (Standard `ladenreich-admin`). Keine Admin-Rechte im Client prüfen, immer auf dem Server.
- **Design schlicht halten:** eine Akzentfarbe (#1f5c3f), neutrale Flächen, keine Verläufe, keine Glows, keine Emojis in Überschriften oder Buttons, keine Pill-Badges. Gestaltungssystem in `DESIGN.md` („Kontoblatt“): Papierfläche `#fbfcf8` auf `#e6eae3`, Linien statt Karten, Familjen Grotesk aus `public/fonts/` (kein Inter), Zahlen mit `tabular-nums`, Flächen eckig und Bedienelemente mit 2 px Radius. Neue Ansichten nutzen vorhandene Klassen (`panel`, `row`, `subsection`, `actions`, `btn`, `muted`, `small`, `warn-line`), die Welt-Klassen (`welt-row`, `welt-input`, `welt-form`) und die Navigations-Klassen (`main-tabs`, `subtabs`, `menu-*`, `site-tiles`). Mobil 390 px ohne Überlauf. Produktwahrheit steht in `PRODUCT.md`.
- **Navigation:** Haupt-Tabs, Unter-Tabs und Menü stehen zentral in `src/navigation.ts` (`NAV`, `MainTab`, `SubTab`, `targetFor`). Neue Seiten als Unter-Tab eintragen und in `src/App.tsx` rendern; alte `Tab`-Ziele bleiben über `targetFor` gültig.
- **Sprache:** kurze, klare deutsche Sätze in der Oberfläche.
- **Fortschritt.md nach jedem Arbeitsschritt aktualisieren.**

## Befehle

```bash
npm install
npm run db:migrate   # Migrationen auf PGlite (.data/pglite) oder DATABASE_URL
npm run dev          # Server 8787 + Vite 3000 zusammen (scripts/dev.mjs)
npm run server       # nur API + Bots
npm run dev:web      # nur Vite (Proxy /api → 8787)
npm run build && npm start   # gebaute App über den Server auf 8787
npm test             # Vitest: src-Tests + server/helpers.test.ts (echte DB + HTTP)
npm run typecheck
npm run build
```

Nach jeder Logikänderung: `npm test` und `npm run build`. Bei Oberflächenänderungen im Browser prüfen (Vorschau), mobil 390 px auf Überlauf achten.

## Tests

- `src/game/*.test.ts`: reine Engine- und Balance-Tests (historisch, bleiben gültig).
- `server/helpers.test.ts`: **die echten Tests** – je Test frische PGlite-Datenbank (`memory://`), `migrate()`, `createApp()`, `listen(0)`, echte `fetch`-Aufrufe. Decken Spieltag, Bots über mehrere Tage, Markthandel Spieler↔Bots, Admin-Steuerung und Neustart mit Datei-Datenbank ab.
- `src/App.test.tsx`: Oberfläche im jsdom gegen einen echten Testserver; `globalThis.fetch` leitet relative `/api`-Aufrufe auf `http://127.0.0.1:<port>` um. Sitzung wird in `localStorage` (`ladenreich-mmo-session-v1`) abgelegt.
- Test-Datenbank wird pro Test frisch aufgesetzt (Speicher) bzw. in einem Temp-Ordner (Neustart-Test). Keine Mocks für Datenbank oder HTTP.

## GitHub und CI

Repo: `donnerkrawall/ladenreich`, Branch `main`. Die Sandbox hat keinen Git-Push-Zugang: Dateien werden über die GitHub-Integration committet oder als Archiv über einen einmaligen Workflow (tmpfiles.org-Upload, SHA256-Prüfung, `npm ci`, `npm test`, `npm run build`, dann Workflow selbst löschen). Stand auf GitHub muss vollständig und baubar sein.

Workflows:
- `lockfile.yml`: erzeugt `package-lock.json` bei Push, falls nötig.
- `screenshots.yml`: `npm ci`, baut, startet **Server mit PGDATA=/tmp/ladenreich-ci-db auf 8787**, startet `vite preview` auf 4173 (Proxy auf 8787), nimmt mit `scripts/screenshots.mjs` die Screenshots inkl. Markt-Bereich auf (Spieler anlegen, Import für Fortgeschritten-Stand, Admin anmelden), committet `docs/screenshots` + Lockfile mit `[skip ci]`.

## Stand

- `server/app.ts` Routen: `/api/health`, `/api/players`, `/api/auth/login`, `/api/session`, `/api/player/{action,password,export,import,reset}`, `/api/world`, `/api/market/listings[/:id[/buy]]`, `/api/orders[/:id/deliver]`, `/api/admin/{login,npcs,bots,bots/:id,bots/:id/action,tick,advance}`.
- `server/auth.ts`: Passwort-Hash (scrypt + Salt), Prüfung, Regel 4–100 Zeichen. `players.password_hash` aus Migration `002_player_password.sql`.
- `server/bots.ts`: `BOT_SEEDS` (5 Profile), `seedBots`, `tickBots`, `runAdminBotAction`, `setBotCash`; Produktion/Angebot einmal pro Spieltag, Käufe max. 3 je Tick, je Produkt einmal.
- `server/marketService.ts`: `createListing`, `cancelListing`, `buyListing` (Transaktion, `for update`, Komplettverkauf → `listing_id = null`); `OrderService` (`getBoard`, `postOrder`, `deliverOrder`, `expireOverdue`) für die Auftragsbörse.
- `src/game/actions.ts`: `PlayerAction`-Typen (neu in Runde 12: `hireBranchManager`, `updateBranch`, `fireBranchManager`, `resolveBranchCard`, `doNpcJob`), `applyPlayerAction(state, action, now, rng)`.
- Runde 12: `src/game/types.ts` um `NpcCompetitor`, `BranchManagerProfile`, `BranchManagerState`, `BranchCard`, `NpcOverflowJob`, `OrderTemplate`, `BoardOrder`, `OrderBoardView`; `src/game/data.ts` um `BRANCH`, `BRANCH_MANAGERS`, `DEFAULT_NPCS`, `NPC_RULES`, `ORDER_RULES`, `ORDER_TEMPLATES`, `NPC_ORDER_TEMPLATES`; `src/game/npcs.ts` (NPC-Regeln, `parseNpcConfig`, `npcEffectivePrice`, `npcDemandFactor`, `npcOverflowJobForDay`); `src/game/orders.ts` (`orderFee`, `orderPostCost`, `validateOrderReward`, `npcOrdersForDay`, `buildOrderBoardView`); `src/game/engine.ts` um Filialleitung, NPC-Nachfrage, Überlauf-Auftrag; `src/game/save.ts` ergänzt `npcs`, `branchCards`, `manager`. Migration `003_orders_npcs.sql` (`order_board`, `order_deliveries`, `world_state.npc_config`). UI: `src/components/BranchPanel.tsx`, `src/components/OrderBoardPanel.tsx`, NPC-Anzeige in `ShopsPanel.tsx`, Überlauf-Auftrag in `JobsPanel.tsx`, NPC-Editor in `WeltPanel.tsx`.
- `src/game/market.ts`: `MARKET`-Regeln, `marketTargetPrice`, `botBuyLimit`, `validateListingInput`, `normalizeStock`, `normalizeBehavior`.
- `src/components/WeltPanel.tsx`: Spielerliste, Markt, Lager, Verkaufen, Geschäfte, Admin-Panel.
- Runde 9: `src/game/types.ts` um `PlayerStats`, `StatTraining`, `ApartmentState`, `CompanyWorkResult`, `lastWork`, `companyShifts`; `src/game/data.ts` um `STAT_DEFS`, `STAT_STEP = 6`, `STAT_MAX = 10`, `COMPANY_WORK`, `APARTMENT`, `APARTMENT_STAFF_TIERS`; `src/game/engine.ts` um `trainStat`, `workInCompany`, `hireApartmentStaff`, `fireApartmentStaff`, `upgradeApartment`, `apartmentSlots`, `apartmentUpgradeCost`; Stat-Wirkung in `simulateShopDay`/`shopCapacity`/`shopAppeal`/`decorUpgradeCost`/`upgradeCostFor`; `endDayWithReport` zieht Appartement-Löhne ab und trainiert Personal. Alte Spielstände werden in `src/game/save.ts` ergänzt.
- `src/navigation.ts`: `NAV` (Zentrale, Geschäfte mit Filialen, Personal, Freelancer, Markt mit Auftragsbörse), `MainTab`, `SubTab`, `Tab`, `targetFor`, `navMain`, `defaultSub`.
- `src/components/Dashboard.tsx`: Seiten `HomeStart` (Kacheln), `HqOverview`, `StreetPage`, `WarehousePage`, `ApartmentStaffPage`, `ApartmentsPage`, `CompanyWorkPage`; `ShopsPanel` mit `section` (Verkauf/Produktion), `WeltPanel` mit `section` (Weltmarkt/Spieler/Admin); `SkillsPanel` zeigt Fähigkeiten.
- Tests: 140 (Engine 50, Balance 14, Runde 3 13, Runde 4 5, Runde 5 6, Runde 9 `home.test.ts` 15, Runde 12 14, Server 12, App 11).
- Offen: E-Mail-Reset und Rate-Limit, Bot-Feinschliff (Kassenreserve, Rösterei, Filialleitung/Auftragsbörse für Bots), Markt-Ware in Betrieben, Werkzeuge/Meisterwege, C3, Lieferketten.
