import { useEffect, useState } from 'react';
import {
  adminAdvance,
  adminBotAction,
  adminFetchBots,
  adminLogin,
  adminPatchBot,
  adminSaveNpcs,
  adminTick,
  buyListing,
  cancelListing,
  createListing,
  type Session,
  type WorldBundle,
  type WorldSnapshot,
} from '../api';
import { DEFAULT_NPCS, LOCATIONS, NPC_RULES, PRODUCTS } from '../game/data';
import { formatMoney, formatPrice, getProduct } from '../game/engine';
import type { MarketStock } from '../game/market';
import { npcPriceNote } from '../game/npcs';
import type { GameState, NpcCompetitor } from '../game/types';
import { HelpLink } from './Encyclopedia';

const ADMIN_STORAGE_KEY = 'ladenreich-admin-key';

interface Props {
  session: Session;
  state: GameState;
  world: WorldSnapshot;
  stock: MarketStock;
  section: 'market' | 'players' | 'admin';
  onBundle: (bundle: WorldBundle) => void;
  onState: (state: GameState) => void;
  onRefresh: () => void;
  onToast: (message: string) => void;
}

const BEHAVIOR_OPTIONS = [
  { value: 0.5, label: 'niedrig' },
  { value: 1, label: 'mittel' },
  { value: 1.5, label: 'hoch' },
];

function productName(id: string): string {
  try {
    return getProduct(id).name;
  } catch {
    return id;
  }
}

/** Markt-Bereich: Weltmarkt, Spielerliste und Admin-Steuerung der Bots als eigene Unter-Tabs. */
export function WeltPanel({ session, state, world, stock, section, onBundle, onState, onRefresh, onToast }: Props) {
  const [busy, setBusy] = useState(false);
  const [sellProduct, setSellProduct] = useState<string>(PRODUCTS[0].id);
  const [sellQty, setSellQty] = useState('1');
  const [sellPrice, setSellPrice] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminKey, setAdminKey] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(ADMIN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [adminError, setAdminError] = useState<string | null>(null);
  const [cashDrafts, setCashDrafts] = useState<Record<string, string>>({});

  const myId = session.playerId;
  const myListings = world.listings.filter((l) => l.sellerId === myId);
  const stockEntries = Object.entries(stock).filter(([, qty]) => qty > 0);

  useEffect(() => {
    if (!adminKey) return;
    adminFetchBots(adminKey)
      .then((bundle) => onBundle(bundle))
      .catch(() => {
        setAdminKey(null);
        try {
          sessionStorage.removeItem(ADMIN_STORAGE_KEY);
        } catch {
          // nichts zu tun
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (fn: () => Promise<WorldBundle>, successMessage?: string, updateState = false) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fn();
      onBundle(res);
      if (updateState && 'state' in res && (res as { state?: GameState }).state) {
        onState((res as { state: GameState }).state);
      }
      if (successMessage) onToast(successMessage);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Das hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  };

  const handleSell = () => {
    const qty = Number(sellQty);
    const price = Number(sellPrice.replace(',', '.'));
    if (!Number.isFinite(qty) || qty < 1) {
      onToast('Bitte eine Menge ab 1 eingeben.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      onToast('Bitte einen Preis größer als 0 eingeben.');
      return;
    }
    void run(
      () => createListing(session, sellProduct, Math.floor(qty), price),
      'Angebot eingestellt.',
    ).then(() => {
      setSellQty('1');
    });
  };

  const handleAdminLogin = async () => {
    setAdminError(null);
    try {
      const token = await adminLogin(adminName.trim(), adminPassword);
      const bundle = await adminFetchBots(token);
      setAdminKey(token);
      setAdminPassword('');
      try {
        sessionStorage.setItem(ADMIN_STORAGE_KEY, token);
      } catch {
        // nur für diesen Tab
      }
      onBundle(bundle);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Admin-Anmeldung fehlgeschlagen.');
    }
  };

  const handleAdminLogout = () => {
    setAdminKey(null);
    setAdminPassword('');
    try {
      sessionStorage.removeItem(ADMIN_STORAGE_KEY);
    } catch {
      // nichts zu tun
    }
  };

  return (
    <div className="stack">
      {section === 'players' && (
      <section className="panel">
        <div className="panel-head">
          <h2>Spieler in dieser Welt</h2>
          <span className="muted small">Welt-Tag {world.worldDay} · {world.tick} Ticks · Datenbank: {world.dbDialect === 'pglite' ? 'PostgreSQL (lokal eingebettet)' : 'PostgreSQL'}</span>
        </div>
        <p className="muted small">
          Alle Spieler nutzen dieselben Regeln. Bots arbeiten, eröffnen Betriebe und handeln auf dem Marktplatz.
        </p>
        <div>
          {world.players.map((p) => (
            <div key={p.id} className="welt-row">
              <div>
                <div className="row-title">
                  {p.name}
                  {p.id === myId ? ' (du)' : ''}
                </div>
                <div className="muted small">
                  {p.isBot ? (p.botEnabled === false ? 'Bot, pausiert' : 'Bot, aktiv') : 'Mensch'} · Level {p.level} · Tag {p.day} · {p.shops} {p.shops === 1 ? 'Betrieb' : 'Betriebe'}
                </div>
              </div>
              <div className="row-right">
                <div className="muted small">{formatMoney(p.cash)} Kasse</div>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {section === 'market' && (
      <>
      <section className="panel">
        <div className="panel-head">
          <h2>Marktplatz</h2>
          <span className="muted small">Handel mit Bots · wirtschaftlicher Wettbewerb</span>
        </div>
        <p className="muted small">
          Kauf günstig, verkaufe teurer. Bots kaufen unter ihrer Preisgrenze (Einkaufspreis +5 bis 25 %); günstige Angebote
          sind schneller dran.
        </p>
        <div className="actions">
          <HelpLink section="market" label="Mehr zur Warenbörse" />
        </div>

        <div className="subsection">
          <h3>Angebote</h3>
          {world.listings.length === 0 ? (
            <p className="muted">Gerade steht kein Angebot auf dem Markt. Bots stellen jeden Tag neue Ware ein.</p>
          ) : (
            PRODUCTS.map((product) => {
              const rows = world.listings.filter((l) => l.productId === product.id);
              if (rows.length === 0) return null;
              const cheapest = Math.min(...rows.map((r) => r.pricePerUnit));
              return (
                <div key={product.id} className="markt-group">
                  <div className="markt-group-head">
                    <strong>{product.name}</strong>
                    <span className="muted small">
                      Einkauf {formatPrice(product.cost)} · günstigstes Angebot {formatPrice(cheapest)}
                    </span>
                  </div>
                  {rows.map((l) => (
                    <div key={l.id} className="welt-row">
                      <div>
                        <div className="row-title">
                          {l.quantity} Stück für {formatPrice(l.pricePerUnit)} je Stück
                        </div>
                        <div className="muted small">
                          von {l.sellerName}
                          {l.sellerIsBot ? ' (Bot)' : l.sellerId === myId ? ' (du)' : ''}
                        </div>
                      </div>
                      <div className="actions">
                        {l.sellerId === myId ? (
                          <button
                            className="btn btn-secondary btn-mini"
                            disabled={busy}
                            onClick={() => void run(() => cancelListing(session, l.id), 'Angebot zurückgezogen.')}
                          >
                            Zurückziehen
                          </button>
                        ) : (
                          <>
                            <button
                              className="btn btn-secondary btn-mini"
                              disabled={busy || state.cash < l.pricePerUnit}
                              onClick={() => void run(() => buyListing(session, l.id, 1), 'Gekauft.', true)}
                            >
                              1 kaufen
                            </button>
                            <button
                              className="btn btn-primary btn-mini"
                              disabled={busy || state.cash < l.pricePerUnit}
                              onClick={() => void run(() => buyListing(session, l.id), 'Gekauft.', true)}
                            >
                              Alle kaufen ({formatMoney(l.pricePerUnit * l.quantity)})
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </div>

        <div className="subsection">
          <h3>Dein Handelslager</h3>
          {stockEntries.length === 0 ? (
            <p className="muted">Noch leer. Kaufe oben Ware, um sie später teurer anzubieten.</p>
          ) : (
            stockEntries.map(([productId, qty]) => (
              <div key={productId} className="welt-row">
                <span>{productName(productId)}</span>
                <span className="muted small">{qty} Stück</span>
              </div>
            ))
          )}
        </div>

        <div className="subsection">
          <h3>Ware anbieten</h3>
          {stockEntries.length === 0 ? (
            <p className="muted small">Du brauchst erst Ware im Handelslager, um ein Angebot einzustellen.</p>
          ) : (
            <div className="welt-form">
              <label className="welt-field">
                <span className="muted small">Produkt</span>
                <select className="welt-input" value={sellProduct} onChange={(e) => setSellProduct(e.target.value)}>
                  {stockEntries.map(([productId]) => (
                    <option key={productId} value={productId}>
                      {productName(productId)} ({stock[productId]} Stück)
                    </option>
                  ))}
                </select>
              </label>
              <label className="welt-field">
                <span className="muted small">Menge</span>
                <input
                  className="welt-input welt-input-small"
                  inputMode="numeric"
                  value={sellQty}
                  onChange={(e) => setSellQty(e.target.value)}
                  aria-label="Menge"
                />
              </label>
              <label className="welt-field">
                <span className="muted small">Preis je Stück (€)</span>
                <input
                  className="welt-input welt-input-small"
                  inputMode="decimal"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  placeholder="z. B. 1,60"
                  aria-label="Preis je Stück"
                />
              </label>
              <button className="btn btn-primary btn-mini" disabled={busy} onClick={handleSell}>
                Anbieten
              </button>
            </div>
          )}
          {myListings.length > 0 && (
            <p className="muted small">
              Deine offenen Angebote: {myListings.map((l) => `${l.quantity} × ${productName(l.productId)} für ${formatPrice(l.pricePerUnit)}`).join(', ')}.
            </p>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Letzte Geschäfte</h2>
          <button className="link-btn" onClick={onRefresh}>Aktualisieren</button>
        </div>
        {world.trades.length === 0 ? (
          <p className="muted">Noch kein Handel. Sobald Bots Ware einstellen und kaufen, erscheint er hier.</p>
        ) : (
          <div>
            {world.trades.map((t) => (
              <div key={t.id} className="welt-row">
                <div>
                  <div className="row-title">
                    {t.quantity} × {productName(t.productId)} für {formatPrice(t.pricePerUnit)}
                  </div>
                  <div className="muted small">
                    {t.buyerName} kauft von {t.sellerName}
                    {t.buyerName === session.playerName || t.sellerName === session.playerName ? ' · mit dir' : ''}
                  </div>
                </div>
                <div className="row-right">
                  <div className="row-value">{formatMoney(t.total)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      </>
      )}

      {section === 'admin' && (
      <section className="panel">
        <div className="panel-head">
          <h2>Admin: Bots steuern</h2>
          {adminKey ? (
            <button className="link-btn" onClick={handleAdminLogout}>Abmelden</button>
          ) : (
            <span className="muted small">Nur für den Besitzer</span>
          )}
        </div>
        {!adminKey ? (
          <>
            <p className="muted small">
              Mit dem Admin-Zugang kannst du Bots pausieren, ihre Kasse setzen, ihr Verhalten ändern, einzelne
              Aktionen auslösen und Tage vorspulen. Der Admin-Zugang wird beim Serverstart über die Umgebungsvariablen{' '}
              <code>ADMIN_USER</code> und <code>ADMIN_PASSWORD</code> festgelegt.
            </p>
            <div className="welt-form">
              <input
                className="welt-input welt-input-small"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Admin-Name"
                aria-label="Admin-Name"
                autoComplete="username"
              />
              <input
                className="welt-input welt-input-small"
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Admin-Passwort"
                aria-label="Admin-Passwort"
                autoComplete="current-password"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleAdminLogin();
                }}
              />
              <button className="btn btn-secondary btn-mini" onClick={() => void handleAdminLogin()}>
                Anmelden
              </button>
            </div>
            {adminError && <div className="inline-error small">{adminError}</div>}
          </>
        ) : (
          <>
            <div className="actions admin-actions">
              <button
                className="btn btn-secondary btn-mini"
                disabled={busy}
                onClick={() => void run(() => adminTick(adminKey), 'Bots haben gehandelt.')}
              >
                Bots handeln lassen
              </button>
              <button
                className="btn btn-secondary btn-mini"
                disabled={busy}
                onClick={() => void run(() => adminAdvance(adminKey, 1), 'Ein Tag vergangen.')}
              >
                1 Tag vorspulen
              </button>
              <button
                className="btn btn-secondary btn-mini"
                disabled={busy}
                onClick={() => void run(() => adminAdvance(adminKey, 3), 'Drei Tage vergangen.')}
              >
                3 Tage vorspulen
              </button>
            </div>
            <p className="muted small">
              Vorspulen lässt die Weltuhr weiterlaufen: Deine Betriebe rechnen die Tage ab (wie offline), Bots spielen
              ihre Tage nach. Bots handeln auch von selbst, solange der Server läuft.
            </p>
            <div>
              {world.bots.map((bot) => (
                <div key={bot.id} className="admin-bot">
                  <div className="welt-row">
                    <div>
                      <div className="row-title">{bot.name}</div>
                      <div className="muted small">
                        Level {bot.level} · Tag {bot.day} · {bot.shops} {bot.shops === 1 ? 'Betrieb' : 'Betriebe'} · {formatMoney(bot.cash)} Kasse
                      </div>
                    </div>
                    <label className="welt-check">
                      <input
                        type="checkbox"
                        checked={bot.botEnabled !== false}
                        disabled={busy}
                        onChange={(e) =>
                          void run(() => adminPatchBot(adminKey, bot.id, { enabled: e.target.checked }), e.target.checked ? `${bot.name} ist aktiv.` : `${bot.name} ist pausiert.`)
                        }
                      />
                      <span className="small">Aktiv</span>
                    </label>
                  </div>
                  <div className="welt-form">
                    <label className="welt-field">
                      <span className="muted small">Kasse (€)</span>
                      <div className="welt-inline">
                        <input
                          className="welt-input welt-input-small"
                          inputMode="decimal"
                          value={cashDrafts[bot.id] ?? ''}
                          placeholder={bot.cash.toFixed(2).replace('.', ',')}
                          onChange={(e) => setCashDrafts((d) => ({ ...d, [bot.id]: e.target.value }))}
                          aria-label={`Kasse von ${bot.name}`}
                        />
                        <button
                          className="btn btn-secondary btn-mini"
                          disabled={busy || !(cashDrafts[bot.id] ?? '').trim()}
                          onClick={() => {
                            const value = Number((cashDrafts[bot.id] ?? '').replace(',', '.'));
                            void run(() => adminPatchBot(adminKey, bot.id, { cash: value }), `Kasse von ${bot.name} gesetzt.`).then(() =>
                              setCashDrafts((d) => ({ ...d, [bot.id]: '' })),
                            );
                          }}
                        >
                          Setzen
                        </button>
                      </div>
                    </label>
                    <label className="welt-field">
                      <span className="muted small">Preisverhalten</span>
                      <select
                        className="welt-input"
                        value={nearestOption(bot.behavior.priceAggression)}
                        disabled={busy}
                        onChange={(e) => void run(() => adminPatchBot(adminKey, bot.id, { behavior: { priceAggression: Number(e.target.value) } }))}
                      >
                        {BEHAVIOR_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="welt-field">
                      <span className="muted small">Handelsfreude</span>
                      <select
                        className="welt-input"
                        value={nearestOption(bot.behavior.tradeActivity)}
                        disabled={busy}
                        onChange={(e) => void run(() => adminPatchBot(adminKey, bot.id, { behavior: { tradeActivity: Number(e.target.value) } }))}
                      >
                        {BEHAVIOR_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="welt-field">
                      <span className="muted small">Arbeitsfleiß</span>
                      <select
                        className="welt-input"
                        value={nearestOption(bot.behavior.workEthic)}
                        disabled={busy}
                        onChange={(e) => void run(() => adminPatchBot(adminKey, bot.id, { behavior: { workEthic: Number(e.target.value) } }))}
                      >
                        {BEHAVIOR_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="actions admin-actions">
                    <button className="btn btn-secondary btn-mini" disabled={busy} onClick={() => void run(() => adminBotAction(adminKey, bot.id, 'work'), `${bot.name} arbeitet.`)}>
                      Auftrag
                    </button>
                    <button className="btn btn-secondary btn-mini" disabled={busy} onClick={() => void run(() => adminBotAction(adminKey, bot.id, 'openShop'), `${bot.name} prüft einen Betrieb.`)}>
                      Betrieb
                    </button>
                    <button className="btn btn-secondary btn-mini" disabled={busy} onClick={() => void run(() => adminBotAction(adminKey, bot.id, 'price'), `${bot.name} richtet Preise.`)}>
                      Preise
                    </button>
                    <button className="btn btn-secondary btn-mini" disabled={busy} onClick={() => void run(() => adminBotAction(adminKey, bot.id, 'market'), `${bot.name} handelt.`)}>
                      Markt
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <NpcAdminSection adminKey={adminKey} npcs={world.npcs ?? []} day={state.day} busy={busy} run={run} />
          </>
        )}
      </section>
      )}
    </div>
  );
}

/** E1: Vorlage für das Stadtleben im Admin-UI bearbeiten. */
function NpcAdminSection({
  adminKey,
  npcs,
  day,
  busy,
  run,
}: {
  adminKey: string;
  npcs: NpcCompetitor[];
  day: number;
  busy: boolean;
  run: (fn: () => Promise<WorldBundle>, successMessage?: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<NpcCompetitor[]>(() => npcs.map((n) => ({ ...n })));

  useEffect(() => {
    setDraft(npcs.map((n) => ({ ...n })));
  }, [npcs]);

  const update = (index: number, patch: Partial<NpcCompetitor>) => {
    setDraft((list) => list.map((n, i) => (i === index ? { ...n, ...patch } : n)));
  };
  const add = () => {
    if (draft.length >= NPC_RULES.maxNpcs) return;
    setDraft((list) => [
      ...list,
      {
        id: `npc-${Date.now().toString(36)}`,
        name: 'Neuer Laden',
        locationId: 'altstadt',
        productId: 'coffee',
        price: getProduct('coffee').basePrice,
        specialty: 'Kaffee und mehr',
        enabled: true,
      },
    ]);
  };
  const remove = (index: number) => {
    setDraft((list) => (list.length <= 1 ? list : list.filter((_, i) => i !== index)));
  };
  const save = (list: NpcCompetitor[]) => {
    void run(() => adminSaveNpcs(adminKey, list), 'NPC-Vorlage gespeichert.');
  };

  return (
    <div className="subsection">
      <div className="subsection-head">
        <h3>Stadtleben: NPC-Vorlage</h3>
        <span className="muted small">Gilt für alle Spieler</span>
      </div>
      <p className="muted small">
        Ein bis drei benannte NPC-Läden mit sichtbarem Preis und Spezialität. Einmal pro Woche senkt ein Laden seinen Preis
        für drei Tage um 10 %, nie unter die Selbstkosten. Die Vorlage gilt für alle Spieler und wird bei deren nächstem
        Laden übernommen. Änderungen wirken erst nach „Vorlage speichern“.
      </p>
      <div>
        {draft.map((npc, index) => (
          <div key={npc.id} className="admin-bot">
            <div className="welt-row">
              <div>
                <div className="row-title">{npc.name || 'Ohne Namen'}</div>
                <div className="muted small">{npcPriceNote(npc, draft, day)}</div>
              </div>
              <label className="welt-check">
                <input
                  type="checkbox"
                  checked={npc.enabled}
                  disabled={busy}
                  onChange={(e) => update(index, { enabled: e.target.checked })}
                />
                <span className="small">Aktiv</span>
              </label>
            </div>
            <div className="welt-form npc-form">
              <label className="welt-field">
                <span className="muted small">Name</span>
                <input
                  className="welt-input"
                  value={npc.name}
                  disabled={busy}
                  onChange={(e) => update(index, { name: e.target.value })}
                  aria-label={`NPC-Name ${index + 1}`}
                />
              </label>
              <label className="welt-field">
                <span className="muted small">Standort</span>
                <select
                  className="welt-input"
                  value={npc.locationId}
                  disabled={busy}
                  onChange={(e) => update(index, { locationId: e.target.value })}
                  aria-label={`NPC-Standort ${index + 1}`}
                >
                  {LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.id}>{loc.name}</option>
                  ))}
                </select>
              </label>
              <label className="welt-field">
                <span className="muted small">Spezialität</span>
                <select
                  className="welt-input"
                  value={npc.productId}
                  disabled={busy}
                  onChange={(e) => update(index, { productId: e.target.value })}
                  aria-label={`NPC-Spezialität ${index + 1}`}
                >
                  {PRODUCTS.map((product) => (
                    <option key={product.id} value={product.id}>{product.name}</option>
                  ))}
                </select>
              </label>
              <label className="welt-field">
                <span className="muted small">Preis (€)</span>
                <input
                  className="welt-input welt-input-small"
                  type="number"
                  step="0.05"
                  min="0"
                  value={Number.isFinite(npc.price) ? npc.price : 0}
                  disabled={busy}
                  onChange={(e) => update(index, { price: Number(e.target.value) })}
                  aria-label={`NPC-Preis ${index + 1}`}
                />
              </label>
              <label className="welt-field">
                <span className="muted small">Kurztext</span>
                <input
                  className="welt-input"
                  value={npc.specialty}
                  disabled={busy}
                  onChange={(e) => update(index, { specialty: e.target.value })}
                  aria-label={`NPC-Kurztext ${index + 1}`}
                />
              </label>
            </div>
            <div className="actions admin-actions">
              <button
                className="btn btn-ghost btn-mini"
                disabled={busy || draft.length <= 1}
                onClick={() => remove(index)}
              >
                Entfernen
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="actions admin-actions">
        <button
          className="btn btn-secondary btn-mini"
          disabled={busy || draft.length >= NPC_RULES.maxNpcs}
          onClick={add}
        >
          NPC hinzufügen
        </button>
        <button className="btn btn-primary btn-mini" disabled={busy || draft.length === 0} onClick={() => save(draft)}>
          Vorlage speichern
        </button>
        <button
          className="btn btn-secondary btn-mini"
          disabled={busy}
          onClick={() => {
            const defaults = DEFAULT_NPCS.map((n) => ({ ...n }));
            setDraft(defaults);
            save(defaults);
          }}
        >
          Standardvorlage
        </button>
      </div>
    </div>
  );
}

function nearestOption(value: number): number {
  let best = BEHAVIOR_OPTIONS[0].value;
  for (const option of BEHAVIOR_OPTIONS) {
    if (Math.abs(option.value - value) < Math.abs(best - value)) best = option.value;
  }
  return best;
}
