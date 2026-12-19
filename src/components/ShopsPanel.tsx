import { useEffect, useState } from 'react';
import {
  CUSTOMER_TYPES,
  LOCATIONS,
  PRODUCTS,
  ROASTERY,
  SHOP_TYPES,
  STAFF_TIERS,
  STARTER_PRODUCTS,
} from '../game/data';
import {
  cardInfo,
  customerVoices,
  decorUpgradeCost,
  eventForLocationOnDay,
  formatMoney,
  formatPrice,
  getBranchProfile,
  getLocation,
  getProduct,
  getStaffTier,
  levelFromXp,
  listedProductIds,
  mainBrake,
  previewShopToday,
  previewShopWith,
  projectPlan,
  roastCostPerCup,
  roasteryAppealBonus,
  roasteryCupsPerShop,
  roasteryUnlockBlock,
  roundTo5Cents,
  simulateShopDay,
  slotsForShop,
  suggestedPrice,
  upgradeCostFor,
} from '../game/engine';
import { activeNpcs, npcEffectivePrice, npcPriceRelation, npcRivalsFor } from '../game/npcs';
import type { GameState, Location, Shop, ShopDayResult, ShopType } from '../game/types';
import type { Tab } from '../App';

import type { Act } from '../game/actions';

interface PanelProps {
  state: GameState;
  act: Act;
  onGo: (tab: Tab) => void;
  shopLimit: number;
  section?: 'sales' | 'production';
}

export function ShopsPanel({ state, act, onGo, shopLimit, section = 'sales' }: PanelProps) {
  if (section === 'production') {
    return (
      <div className="stack">
        <section className="panel">
          <h2>Produktion</h2>
          <p className="muted">
            Eigene Produktion für deine Geschäfte: Die Rösterei liefert Kaffee an deine Betriebe und senkt den Einkaufspreis.
          </p>
        </section>
        <RoasterySection state={state} act={act} />
      </div>
    );
  }

  return (
    <div className="stack">
      {state.shops.length === 0 && (
        <section className="panel">
          <h2>Noch kein Betrieb</h2>
          <p className="muted">
            Aufträge bringen dir das Startkapital. Danach eröffnest du unten deinen ersten Kramstand.
          </p>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => onGo('jobs')}>Zu den Aufträgen</button>
          </div>
        </section>
      )}

      {state.shops.map((shop) => (
        <ShopCard key={shop.id} state={state} shop={shop} act={act} />
      ))}

      <NpcPanel state={state} />

      <RoasterySection state={state} act={act} />

      <NewShopSection state={state} act={act} shopLimit={shopLimit} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Preis-Zeile                                                         */
/* ------------------------------------------------------------------ */

interface PriceRowProps {
  state: GameState;
  shop: Shop;
  productId: string;
  act: Act;
}

function PriceRow({ state, shop, productId, act }: PriceRowProps) {
  const product = getProduct(productId);
  const loc = getLocation(shop.locationId);
  const listed = productId in shop.prices;
  const current = shop.prices[productId];
  const tip = suggestedPrice(product, loc);
  const slotsFull = listedProductIds(shop).length >= slotsForShop(shop, state.tools);
  const [draft, setDraft] = useState(listed ? current.toFixed(2).replace('.', ',') : '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(listed ? current.toFixed(2).replace('.', ',') : '');
    setError(null);
  }, [listed, current]);

  const apply = (value: number) => {
    setError(null);
    act({ type: 'setPrice', shopId: shop.id, productId, price: value });
  };

  const applyDraft = () => {
    const parsed = Number(draft.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Bitte einen gültigen Preis eingeben.');
      return;
    }
    apply(parsed);
  };

  const step = (delta: number) => {
    const base = Number.isFinite(current) ? current : tip;
    apply(Math.max(0.05, roundTo5Cents(base + delta)));
  };

  return (
    <div className="product-row">
      <div className="product-info">
        <div className="product-name">{product.name}</div>
        <div className="muted small">
          Einkauf {formatMoney(product.cost)}, Referenz {formatPrice(product.basePrice * loc.priceIndex)}
          {listed && state.extraTools.marginEye ? `, Marge ${formatMoney(current - product.cost)} pro Stück` : ''}
        </div>
      </div>

      {listed ? (
        <div className="price-controls">
          <button className="stepper" onClick={() => step(-0.1)} aria-label={`${product.name}: Preis senken`}>−</button>
          <input
            className="price-input"
            inputMode="decimal"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={applyDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyDraft();
            }}
            aria-label={`Preis für ${product.name}`}
          />
          <span className="euro">€</span>
          <button className="stepper" onClick={() => step(0.1)} aria-label={`${product.name}: Preis erhöhen`}>+</button>
          <button className="btn btn-mini btn-secondary" onClick={() => apply(tip)}>
            Tipp {formatPrice(tip)}
          </button>
          <button className="btn btn-mini btn-ghost" onClick={() => act({ type: 'setPrice', shopId: shop.id, productId, price: null })}>
            Entfernen
          </button>
        </div>
      ) : (
        <div className="price-controls">
          <span className="muted small">Tipp: {formatPrice(tip)}</span>
          <button
            className="btn btn-mini btn-secondary"
            disabled={slotsFull}
            onClick={() => apply(tip)}
          >
            Ins Regal legen
          </button>
        </div>
      )}

      {error && <div className="inline-error small">{error}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Live-Vorschau (A1)                                                  */
/* ------------------------------------------------------------------ */

function deltaText(value: number, current: number, unit: string, digits = 0): string {
  const diff = value - current;
  if (Math.abs(diff) < (digits === 0 ? 0.5 : 0.005)) return 'gleich';
  const sign = diff > 0 ? '+' : '−';
  const abs = Math.abs(diff);
  const text = digits === 0 ? String(Math.round(abs)) : abs.toFixed(2).replace('.', ',');
  return `${sign}${text}${unit ? ` ${unit}` : ''}`;
}

function deltaMoney(value: number, current: number): string {
  const diff = value - current;
  if (Math.abs(diff) < 0.005) return 'gleich';
  return `${diff > 0 ? '+' : '−'}${formatMoney(Math.abs(diff))}`;
}

interface LivePreviewProps {
  state: GameState;
  shop: Shop;
  act: Act;
  current: ShopDayResult;
}

function LivePreview({ state, shop, act, current }: LivePreviewProps) {
  const cfg = SHOP_TYPES[shop.type];
  const [priceMult, setPriceMult] = useState(1);
  const [decor, setDecor] = useState(shop.decor);
  const [ownerDraft, setOwnerDraft] = useState(shop.ownerWorks);

  useEffect(() => {
    setPriceMult(1);
    setDecor(shop.decor);
    setOwnerDraft(shop.ownerWorks);
  }, [shop.id, shop.decor, shop.ownerWorks, shop.prices]);

  const next = previewShopWith(state, shop, { priceMultiplier: priceMult, decor, ownerWorks: ownerDraft });
  const changed = priceMult !== 1 || decor !== shop.decor || ownerDraft !== shop.ownerWorks;

  let decorCost = 0;
  if (decor > shop.decor) {
    for (let i = shop.decor; i < decor; i++) {
      decorCost += decorUpgradeCost({ ...shop, decor: i }, state.tools, state.extraTools.craftKit) ?? 0;
    }
    decorCost = Math.round(decorCost * 100) / 100;
  }
  const canAfford = decor <= shop.decor || state.cash >= decorCost;

  const apply = () => {
    act({
      type: 'applyShopDraft',
      shopId: shop.id,
      priceMultiplier: priceMult !== 1 ? priceMult : undefined,
      decorTo: decor !== shop.decor ? decor : undefined,
      ownerWorks: ownerDraft !== shop.ownerWorks ? ownerDraft : undefined,
    });
  };

  return (
    <div className="preview">
      <div className="subsection-head">
        <h3>Live-Vorschau</h3>
        <span className="muted small">Ziehen, Wirkung sehen, dann übernehmen.</span>
      </div>

      <div className="slider-row">
        <label htmlFor={`price-${shop.id}`}>Preisniveau</label>
        <input
          id={`price-${shop.id}`}
          type="range"
          min={0.7}
          max={1.3}
          step={0.05}
          value={priceMult}
          onChange={(e) => setPriceMult(Number(e.target.value))}
        />
        <span className="slider-value">{Math.round(priceMult * 100)} %</span>
      </div>

      <div className="slider-row">
        <label htmlFor={`decor-${shop.id}`}>Umbau-Stufe</label>
        <input
          id={`decor-${shop.id}`}
          type="range"
          min={0}
          max={cfg.maxDecor}
          step={1}
          value={decor}
          onChange={(e) => setDecor(Number(e.target.value))}
        />
        <span className="slider-value">Stufe {decor}</span>
      </div>

      <div className="slider-row">
        <label htmlFor={`owner-${shop.id}`}>Deine Schicht</label>
        <label className="checkbox-row">
          <input
            id={`owner-${shop.id}`}
            type="checkbox"
            checked={ownerDraft}
            onChange={(e) => setOwnerDraft(e.target.checked)}
          />
          <span className="small">Ich arbeite hier (kostet 1 Fokus am Tagesende)</span>
        </label>
        <span className="slider-value">{ownerDraft ? 'an' : 'aus'}</span>
      </div>

      <div className="preview-grid">
        <div className="preview-stat">
          <span className="stat-label">Kundenstrom</span>
          <span className="preview-value">{Math.round(next.demand)}</span>
          <span className="muted small">{deltaText(next.demand, current.demand, 'Kunden')}</span>
        </div>
        <div className="preview-stat">
          <span className="stat-label">Zufriedenheit</span>
          <span className="preview-value">{next.satisfaction} %</span>
          <span className="muted small">{deltaText(next.satisfaction, current.satisfaction, '%')}</span>
        </div>
        <div className="preview-stat">
          <span className="stat-label">Gewinn pro Tag</span>
          <span className={`preview-value ${next.profit >= 0 ? '' : 'bad'}`}>{formatMoney(next.profit)}</span>
          <span className="muted small">{deltaMoney(next.profit, current.profit)}</span>
        </div>
      </div>

      {decor > shop.decor && (
        <div className="muted small">
          Umbau auf Stufe {decor} kostet {formatMoney(decorCost)}.
          {!canAfford && <span className="bad"> Nicht genug Geld in der Kasse.</span>}
        </div>
      )}
      {decor < shop.decor && (
        <div className="muted small">Zurückbauen bringt kein Geld zurück.</div>
      )}

      <div className="actions">
        <button className="btn btn-primary btn-mini" disabled={!changed || !canAfford} onClick={apply}>
          Übernehmen
        </button>
        <button
          className="btn btn-ghost btn-mini"
          disabled={!changed}
          onClick={() => {
            setPriceMult(1);
            setDecor(shop.decor);
            setOwnerDraft(shop.ownerWorks);
          }}
        >
          Zurücksetzen
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Betriebs-Karte                                                      */
/* ------------------------------------------------------------------ */

interface ShopCardProps {
  state: GameState;
  shop: Shop;
  act: Act;
}

function ShopCard({ state, shop, act }: ShopCardProps) {
  const cfg = SHOP_TYPES[shop.type];
  const loc = getLocation(shop.locationId);
  const level = levelFromXp(state.xp);
  const preview = previewShopToday(state, shop);
  const usedSlots = listedProductIds(shop).length;
  const totalSlots = slotsForShop(shop, state.tools);
  const [confirmClose, setConfirmClose] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const eventToday = eventForLocationOnDay(state.day, shop.locationId);
  const projects = projectPlan(state, shop);
  const openCards = state.cards.filter((c) => !c.used);
  const upgradeCost = upgradeCostFor(state, shop);
  const upgradeBlocked =
    level < SHOP_TYPES.shop.requiredLevel
      ? `Braucht Level ${SHOP_TYPES.shop.requiredLevel}`
      : state.cash < upgradeCost
        ? `Zu wenig Geld (${formatMoney(upgradeCost)} nötig)`
        : null;

  const voices = customerVoices(state, shop, preview);
  const brake = mainBrake(state, shop, preview);
  const manager = shop.manager ?? null;

  return (
    <article className="panel shop-card">
      <div className="shop-head">
        <div>
          <h2>{shop.name}</h2>
          <div className="muted small">
            {cfg.label}, {loc.name}
            {manager ? ` · Filialleitung: ${getBranchProfile(manager.profileId).name}` : ''}
          </div>
        </div>
        <div className="shop-profit-wrap">
          <div className={`shop-profit ${preview.profit >= 0 ? 'good' : 'bad'}`}>{formatMoney(preview.profit)}</div>
          <div className="muted small">Prognose heute</div>
        </div>
      </div>

      <div className="stat-line">
        <span>Umsatz {formatMoney(preview.revenue)}</span>
        <span>Verkäufe {Math.round(preview.units)} von {preview.capacity}</span>
        <span>Zufriedenheit {preview.satisfaction} %</span>
        <span>{preview.ownerWorked ? 'Du arbeitest' : preview.unstaffed ? 'Unbesetzt' : manager ? 'Filialleitung führt' : 'Personal läuft'}</span>
      </div>

      {preview.lostUnits > 0.5 && (
        <div className="warn-line">
          {preview.budgetLimited
            ? `Das Lagerbudget ist zu knapp: ${Math.round(preview.lostUnits)} Verkäufe blieben liegen.`
            : `${Math.round(preview.lostUnits)} Verkäufe blieben liegen, weil die Kapazität nicht reichte.`}
        </div>
      )}
      {preview.unstaffed && (
        <div className="warn-line">Niemand ist eingeteilt. Der Betrieb läuft nur mit 75 % Kapazität.</div>
      )}
      {eventToday && (
        <div className="warn-line">
          Stadtpuls heute: {eventToday.name}. {eventToday.description}
        </div>
      )}

      <div className="voices" aria-label="Kundenstimmen">
        {voices.map((voice) => (
          <div key={`${voice.type}-${voice.text}`} className="voice">
            <span className="voice-label">{voice.label}</span>
            <span>{voice.text}</span>
          </div>
        ))}
      </div>

      {state.tools.sales && (
        <div className="mix-box">
          <div className="subsection-head">
            <h3>Kundenmix am Standort</h3>
            <span className="muted small">Kundenblick</span>
          </div>
          {CUSTOMER_TYPES.map((type) => (
            <div key={type.id} className="mix-row">
              <span className="mix-label">{type.label}</span>
              <div className="meter mix-meter">
                <div className="meter-fill" style={{ width: `${Math.round(loc.mix[type.id] * 100)}%` }} />
              </div>
              <span className="mix-value">{Math.round(loc.mix[type.id] * 100)} %</span>
            </div>
          ))}
          <div className="muted small">Hauptbremse: {brake.text}</div>
        </div>
      )}

      {manager ? (
        <div className="subsection">
          <div className="muted small">
            Filialleitung aktiv. Preisniveau, Sortiment und Lagerbudget änderst du unter Geschäfte → Filialen.
            {manager.oneDay ? ` Für den nächsten Tagesabschluss: ${manager.oneDay.label}` : ''}
          </div>
        </div>
      ) : (
        <LivePreview state={state} shop={shop} act={act} current={preview} />
      )}

      <div className="subsection">
        <div className="subsection-head">
          <h3>Kontaktkarten</h3>
          <span className="muted small">Zwei erfolgreiche Aufträge derselben Art bringen eine Karte.</span>
        </div>
        {shop.dayBoost && (
          <div className="row">
            <div>
              <div className="row-title">Aktiv: {cardInfo(shop.dayBoost).title}</div>
              <div className="muted small">
                {cardInfo(shop.dayBoost).description} Gilt für den nächsten Tagesabschluss.
              </div>
            </div>
          </div>
        )}
        {openCards.map((card) => (
          <div key={card.id} className="row">
            <div>
              <div className="row-title">{cardInfo(card.skill).title}</div>
              <div className="muted small">
                {cardInfo(card.skill).description} Erhalten an Tag {card.earnedOnDay}.
              </div>
            </div>
            <button
              className="btn btn-secondary btn-mini"
              disabled={shop.dayBoost !== null}
              onClick={() => act({ type: 'useContactCard', shopId: shop.id, cardId: card.id })}
            >
              Einsetzen
            </button>
          </div>
        ))}
        {!shop.dayBoost && openCards.length === 0 && (
          <div className="muted small">
            Keine Karte übrig. Erfolgreiche Aufträge im Tab Aufträge füllen deinen Kontaktstand.
          </div>
        )}
      </div>

      <div className="subsection">
        <div className="subsection-head">
          <h3>Preise und Sortiment</h3>
          <span className="muted small">Regalplätze: {usedSlots} von {totalSlots}</span>
        </div>
        {manager ? (
          manager.products.map((id) => (
            <div key={id} className="product-row">
              <div className="product-info">
                <div className="product-name">{getProduct(id).name}</div>
                <div className="muted small">Preisniveau {manager.priceLevel} % · die Filiale führt das Sortiment selbst</div>
              </div>
              <span className="small">{formatPrice(shop.prices[id] ?? 0)}</span>
            </div>
          ))
        ) : (
          PRODUCTS.map((product) => (
            <PriceRow key={product.id} state={state} shop={shop} productId={product.id} act={act} />
          ))
        )}
      </div>

      <div className="subsection">
        <div className="subsection-head">
          <h3>Umbau-Projekte und Personal</h3>
          <span className="muted small">Gebaut: {shop.decor} von {cfg.maxDecor}, Belegschaft: {shop.staff.length} von {cfg.maxStaff}</span>
        </div>
        {projects.map((step) => (
          <div key={step.index} className="row">
            <div>
              <div className="row-title">
                {step.info.name}
                {step.status === 'built' ? ' (gebaut)' : step.status === 'next' ? ' (als Nächstes)' : ''}
              </div>
              <div className="muted small">{step.info.description}</div>
              {step.status === 'next' && step.cost !== null && (
                <div className="muted small">
                  Gewinn pro Tag: {formatMoney(step.profitBefore)} → {formatMoney(step.profitAfter)}
                  {step.paybackDays !== null ? `, bezahlt sich in ${step.paybackDays} Tagen` : ''}.
                  {!step.canAfford ? ` Nicht genug Geld (${formatMoney(step.cost)} nötig).` : ''}
                </div>
              )}
              {step.status === 'next' && step.profitAfter <= step.profitBefore + 0.004 && (
                <div className="warn-line">
                  Lohnt sich am aktuellen Stand gerade nicht: Der Betrieb ist schon ausgelastet, mehr Aufmachung bringt kaum
                  zusätzliche Verkäufe, kostet aber Unterhalt jeden Tag.
                </div>
              )}
            </div>
            {step.status === 'next' && step.cost !== null && (
              <button
                className="btn btn-secondary btn-mini"
                disabled={!step.canAfford}
                onClick={() => act({ type: 'upgradeDecor', shopId: shop.id })}
              >
                Bauen ({formatMoney(step.cost)})
              </button>
            )}
            {step.status === 'built' && step.index === shop.decor - 1 && (
              <button
                className="btn btn-ghost btn-mini"
                onClick={() => act({ type: 'downgradeDecor', shopId: shop.id })}
              >
                Zurückbauen
              </button>
            )}
          </div>
        ))}

        {shop.staff.map((member) => (
          <div key={member.id} className="row">
            <div>
              <div className="row-title">{member.name}</div>
              <div className="muted small">
                {getStaffTier(member.tier).label}, {formatMoney(getStaffTier(member.tier).wage)} Lohn pro Tag
              </div>
            </div>
            <button
              className="btn btn-ghost btn-mini"
              onClick={() => act({ type: 'fireStaff', shopId: shop.id, memberId: member.id })}
            >
              Entlassen
            </button>
          </div>
        ))}

        {shop.staff.length < cfg.maxStaff && (
          <div className="actions hire-actions">
            {STAFF_TIERS.map((tier) => (
              <button
                key={tier.tier}
                className="btn btn-secondary btn-mini"
                onClick={() => act({ type: 'hireStaff', shopId: shop.id, tier: tier.tier })}
              >
                {tier.label} einstellen ({formatMoney(tier.hireCost)}, {formatMoney(tier.wage)}/Tag)
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="subsection">
        <div className="subsection-head">
          <h3>Standort und Umbau</h3>
        </div>
        {shop.type === 'cart' && (
          <div className="row">
            <div>
              <div className="row-title">Umbau zum Laden</div>
              <div className="muted small">
                Mehr Kapazität, mehr Regalplätze, mehr Personal.
                {upgradeBlocked ? ` ${upgradeBlocked}.` : ` Kostet ${formatMoney(upgradeCost)}.`}
              </div>
            </div>
            <button
              className="btn btn-secondary btn-mini"
              disabled={upgradeBlocked !== null}
              onClick={() => act({ type: 'upgradeShopToLaden', shopId: shop.id })}
            >
              Ausbauen
            </button>
          </div>
        )}

        <div className="row">
          <div>
            <div className="row-title">Standort wechseln</div>
            <div className="muted small">
              Umzug kostet {formatMoney(cfg.moveCost)}. Die Preise werden am neuen Standort auf den Tipp gesetzt.
            </div>
          </div>
          <button className="btn btn-secondary btn-mini" onClick={() => setMoveOpen((v) => !v)}>
            {moveOpen ? 'Schließen' : 'Standorte ansehen'}
          </button>
        </div>

        {moveOpen && (
          <div className="move-list">
            {LOCATIONS.filter((l) => l.id !== shop.locationId && !state.shops.some((s) => s.locationId === l.id)).map((target) => {
              const prices: Record<string, number> = {};
              if (manager) {
                for (const id of manager.products) {
                  prices[id] = Math.max(0.05, roundTo5Cents((suggestedPrice(getProduct(id), target) * manager.priceLevel) / 100));
                }
              } else {
                for (const id of listedProductIds(shop)) prices[id] = suggestedPrice(getProduct(id), target);
              }
              const hypothetical: Shop = { ...shop, locationId: target.id, prices };
              const res = simulateShopDay(state, hypothetical, { ownerWorked: shop.ownerWorks && state.focus > 0 });
              return (
                <div key={target.id} className="location-row">
                  <div>
                    <div className="row-title">{target.name}</div>
                    <div className="muted small">
                      Miete {formatMoney(target.rent)}/Tag, Laufkundschaft {target.footTraffic}
                    </div>
                  </div>
                  <div className="row-right">
                    <div className={`row-value ${res.profit >= 0 ? 'good' : 'bad'}`}>{formatMoney(res.profit)}/Tag</div>
                    <button
                      className="btn btn-secondary btn-mini"
                      onClick={() => {
                        act({ type: 'moveShop', shopId: shop.id, locationId: target.id });
                        setMoveOpen(false);
                      }}
                    >
                      Umziehen ({formatMoney(cfg.moveCost)})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="row">
          <div>
            <div className="row-title">Betrieb schließen</div>
            <div className="muted small">Der Betrieb wird gelöscht. Die Kasse bleibt, wie sie ist.</div>
          </div>
          {confirmClose ? (
            <div className="actions">
              <button
                className="btn btn-danger btn-mini"
                onClick={() => act({ type: 'closeShop', shopId: shop.id })}
              >
                Wirklich schließen
              </button>
              <button className="btn btn-ghost btn-mini" onClick={() => setConfirmClose(false)}>Abbrechen</button>
            </div>
          ) : (
            <button className="btn btn-ghost btn-mini" onClick={() => setConfirmClose(true)}>Schließen</button>
          )}
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* E1: Stadtleben – NPC-Läden                                          */
/* ------------------------------------------------------------------ */

function NpcPanel({ state }: { state: GameState }) {
  const npcs = activeNpcs(state.npcs);
  if (npcs.length === 0) {
    return (
      <section className="panel">
        <h2>Stadtleben: NPC-Läden</h2>
        <p className="muted small">Gerade sind keine NPC-Läden aktiv. Der Admin kann die Vorlage im Admin-UI einstellen.</p>
      </section>
    );
  }
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Stadtleben: NPC-Läden</h2>
        <span className="muted small">Preise vergleichen und reagieren</span>
      </div>
      <p className="muted small">
        Benannte Läden in der Stadt haben sichtbare Preise und Spezialitäten. Einmal pro Woche senkt ein Laden seinen Preis
        für drei Tage um 10 %, nie unter die Selbstkosten. In festen Läden (kein Kramstand) sind Kunden mit deinem Preis
        innerhalb von ±15 % um den NPC-Preis zufrieden. Bist du teurer, kaufen sie beim Nachbarn.
      </p>
      {npcs.map((npc) => {
        const loc = getLocation(npc.locationId);
        const product = getProduct(npc.productId);
        const rivals = npcRivalsFor(state.npcs, npc.locationId, npc.productId, state.day);
        const price = rivals[0]?.price ?? npcEffectivePrice(npc, state.npcs, state.day);
        const promo = rivals[0]?.promo ?? null;
        const ownShops = state.shops.filter(
          (s) => s.locationId === npc.locationId && typeof s.prices[npc.productId] === 'number',
        );
        return (
          <div key={npc.id} className="welt-row">
            <div>
              <div className="row-title">
                {npc.name} · {loc.name}
              </div>
              <div className="muted small">
                {npc.specialty} · {product.name} für {formatPrice(price)}
                {promo ? ` (Aktion ${promo.percent} % bis Tag ${promo.untilDay})` : ''}
              </div>
              {ownShops.map((s) => {
                const ownPrice = s.prices[npc.productId];
                const relation = npcPriceRelation(ownPrice, price);
                return (
                  <div key={s.id} className="muted small">
                    Dein Preis in {s.name}: {formatPrice(ownPrice)} · {relation.text}
                    {s.type === 'shop' && relation.status === 'expensive' ? ' · Kunden kaufen eher beim NPC' : ''}
                  </div>
                );
              })}
            </div>
            {ownShops.length === 0 && (
              <span className="muted small">Kein eigener Betrieb an diesem Standort</span>
            )}
          </div>
        );
      })}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Rösterei (D2)                                                       */
/* ------------------------------------------------------------------ */

function RoasterySection({ state, act }: { state: GameState; act: Act }) {
  const r = state.roastery;
  const block = roasteryUnlockBlock(state);
  const coffeeShops = state.shops.filter((s) => 'coffee' in s.prices).length;
  const coffeeCost = getProduct('coffee').cost;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Rösterei</h2>
        <span className="muted small">Nebenbetrieb ab Level {ROASTERY.requiredLevel}</span>
      </div>
      {!r ? (
        <>
          <p className="muted">
            Eine eigene Rösterei liefert Kaffee an deine Betriebe. Jede Tasse kostet dich dann nur noch den Röstpreis statt {formatMoney(coffeeCost)}.
            Mehr Qualität oder eine dunklere Röstung heben die Anziehung, kosten aber mehr pro Tasse.
          </p>
          <div className="row">
            <div>
              <div className="row-title">Rösterei eröffnen</div>
              <div className="muted small">
                Kostet {formatMoney(ROASTERY.setupCost)}. {block ?? 'Menge, Qualität und Röstung stellst du danach selbst ein.'}
              </div>
            </div>
            <button
              className="btn btn-secondary btn-mini"
              disabled={block !== null}
              onClick={() => act({ type: 'openRoastery' })}
            >
              Rösterei eröffnen ({formatMoney(ROASTERY.setupCost)})
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted small">
            Eigener Kaffee: {formatMoney(roastCostPerCup(r))} pro Tasse statt {formatMoney(coffeeCost)}. Anziehung +{Math.round(roasteryAppealBonus(r) * 100)} %.
            Pro Betrieb mit Kaffee im Sortiment: {roasteryCupsPerShop(state)} Tassen am Tag ({coffeeShops} {coffeeShops === 1 ? 'Betrieb' : 'Betriebe'}).
          </p>
          <div className="row">
            <div>
              <div className="row-title">Menge</div>
              <div className="muted small">Tassen pro Tag, geteilt auf deine Betriebe mit Kaffee</div>
            </div>
            <div className="actions">
              {ROASTERY.quantities.map((q) => (
                <button
                  key={q}
                  className={`btn btn-mini ${r.quantity === q ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => act({ type: 'setRoastery', patch: { quantity: q } })}
                >
                  {q} Tassen
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <div>
              <div className="row-title">Qualität</div>
              <div className="muted small">Mehr Qualität kostet pro Tasse und zieht mehr Kunden an</div>
            </div>
            <div className="actions">
              {ROASTERY.qualities.map((q) => (
                <button
                  key={q.id}
                  className={`btn btn-mini ${r.quality === q.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => act({ type: 'setRoastery', patch: { quality: q.id } })}
                >
                  {q.label} ({formatMoney(q.cost)})
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <div>
              <div className="row-title">Röstung</div>
              <div className="muted small">Dunkler kostet etwas mehr und hebt die Anziehung</div>
            </div>
            <div className="actions">
              {ROASTERY.roasts.map((ro) => (
                <button
                  key={ro.id}
                  className={`btn btn-mini ${r.roast === ro.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => act({ type: 'setRoastery', patch: { roast: ro.id } })}
                >
                  {ro.label}
                </button>
              ))}
            </div>
          </div>
          <div className="muted small">
            {coffeeShops === 0
              ? 'Kein Betrieb hat Kaffee im Sortiment. Lege Kaffee in einem Betrieb ins Regal, damit die Rösterei wirkt.'
              : `Wirkt in ${coffeeShops} ${coffeeShops === 1 ? 'Betrieb' : 'Betrieben'} mit Kaffee im Sortiment.`}
          </div>
          <div className="actions">
            <button className="btn btn-ghost btn-mini" onClick={() => act({ type: 'closeRoastery' })}>
              Rösterei schließen
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Neuer Betrieb                                                       */
/* ------------------------------------------------------------------ */

function forecastFor(state: GameState, type: ShopType, loc: Location): ShopDayResult {
  const prices: Record<string, number> = {};
  for (const id of STARTER_PRODUCTS[type]) prices[id] = suggestedPrice(getProduct(id), loc);
  const hypothetical: Shop = {
    id: 'preview',
    name: 'Vorschau',
    type,
    locationId: loc.id,
    decor: 0,
    dayBoost: null,
    prices,
    staff: [],
    ownerWorks: true,
    openedOnDay: state.day,
  };
  return simulateShopDay(state, hypothetical, { ownerWorked: state.focus > 0 });
}

interface NewShopProps {
  state: GameState;
  act: Act;
  shopLimit: number;
}

function NewShopSection({ state, act, shopLimit }: NewShopProps) {
  const level = levelFromXp(state.xp);
  const atLimit = state.shops.length >= shopLimit;
  const freeLocations = LOCATIONS.filter((l) => !state.shops.some((s) => s.locationId === l.id));

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Neuer Betrieb</h2>
        <span className="muted small">Betriebe: {state.shops.length} von {shopLimit}</span>
      </div>

      {atLimit ? (
        <p className="muted">
          Du hast die maximale Zahl an Betrieben für dein Level erreicht.
          {level < 5 ? ' Ab Level 5 darfst du einen zweiten Betrieb eröffnen.' : level < 8 ? ' Ab Level 8 darfst du einen dritten Betrieb eröffnen.' : ''}
        </p>
      ) : (
        <>
          <p className="muted">
            Kramstand: {formatMoney(SHOP_TYPES.cart.setupCost)}. Laden: {formatMoney(SHOP_TYPES.shop.setupCost)}, ab Level {SHOP_TYPES.shop.requiredLevel}.
            Die Prognose rechnet mit Tipp-Preisen, ohne Aufmachung und mit deiner Schicht.
          </p>
          {freeLocations.map((loc) => {
            const cartRes = forecastFor(state, 'cart', loc);
            const shopRes = level >= SHOP_TYPES.shop.requiredLevel ? forecastFor(state, 'shop', loc) : null;
            return (
              <div key={loc.id} className="location-row">
                <div>
                  <div className="row-title">{loc.name}</div>
                  <div className="muted small">{loc.blurb}</div>
                  <div className="muted small">
                    Miete {formatMoney(loc.rent)}/Tag, Laufkundschaft {loc.footTraffic}, Preisniveau {Math.round(loc.priceIndex * 100)} %
                  </div>
                </div>
                <div className="location-actions">
                  <div className="muted small">
                    Kramstand: <strong className={cartRes.profit >= 0 ? 'good' : 'bad'}>{formatMoney(cartRes.profit)}/Tag</strong>
                  </div>
                  {shopRes && (
                    <div className="muted small">
                      Laden: <strong className={shopRes.profit >= 0 ? 'good' : 'bad'}>{formatMoney(shopRes.profit)}/Tag</strong>
                    </div>
                  )}
                  <div className="actions">
                    <button
                      className="btn btn-secondary btn-mini"
                      onClick={() => act({ type: 'openShop', shopType: 'cart', locationId: loc.id })}
                    >
                      Kramstand eröffnen ({formatMoney(SHOP_TYPES.cart.setupCost)})
                    </button>
                    {shopRes && (
                      <button
                        className="btn btn-secondary btn-mini"
                        onClick={() => act({ type: 'openShop', shopType: 'shop', locationId: loc.id })}
                      >
                        Laden eröffnen ({formatMoney(SHOP_TYPES.shop.setupCost)})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
