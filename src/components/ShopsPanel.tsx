import { useEffect, useState } from 'react';
import { LOCATIONS, PRODUCTS, SHOP_TYPES, STAFF_TIERS, STARTER_PRODUCTS } from '../game/data';
import {
  closeShop,
  decorUpgradeCost,
  downgradeDecor,
  fireStaff,
  formatMoney,
  getLocation,
  getProduct,
  getStaffTier,
  hireStaff,
  levelFromXp,
  listedProductIds,
  openShop,
  previewShopToday,
  roundTo5Cents,
  setOwnerWorks,
  setPrice,
  simulateShopDay,
  slotsForShop,
  suggestedPrice,
  upgradeDecor,
  upgradeShopToLaden,
} from '../game/engine';
import type { GameState, Location, Shop, ShopType } from '../game/types';

type Act = (mutator: (state: GameState) => GameState) => void;

interface PanelProps {
  state: GameState;
  act: Act;
  onGo: (tab: 'overview' | 'shops' | 'jobs' | 'character') => void;
  shopLimit: number;
}

export function ShopsPanel({ state, act, onGo, shopLimit }: PanelProps) {
  return (
    <div className="stack">
      {state.shops.length === 0 && (
        <section className="card empty-card">
          <h2>Noch kein Betrieb</h2>
          <p className="muted">
            Aufträge bringen dir das Startkapital. Danach eröffnest du unten deinen ersten Kramstand.
          </p>
          <button className="btn btn-primary" onClick={() => onGo('jobs')}>Zu den Aufträgen</button>
        </section>
      )}

      {state.shops.map((shop) => (
        <ShopCard key={shop.id} state={state} shop={shop} act={act} />
      ))}

      <NewShopSection state={state} act={act} shopLimit={shopLimit} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Preis-Zeile                                                         */
/* ------------------------------------------------------------------ */

interface PriceRowProps {
  shop: Shop;
  productId: string;
  act: Act;
}

function PriceRow({ shop, productId, act }: PriceRowProps) {
  const product = getProduct(productId);
  const loc = getLocation(shop.locationId);
  const listed = productId in shop.prices;
  const current = shop.prices[productId];
  const tip = suggestedPrice(product, loc);
  const [draft, setDraft] = useState(listed ? current.toFixed(2).replace('.', ',') : '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(listed ? current.toFixed(2).replace('.', ',') : '');
    setError(null);
  }, [listed, current]);

  const apply = (value: number) => {
    try {
      act((s) => setPrice(s, shop.id, productId, value));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ungültiger Preis');
    }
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

  const marginAtTip = tip - product.cost;

  return (
    <div className={`product-row ${listed ? 'product-listed' : ''}`}>
      <div className="product-info">
        <span className="product-emoji" aria-hidden="true">{product.emoji}</span>
        <div>
          <div className="product-name">{product.name}</div>
          <div className="muted small">
            Einkauf {formatMoney(product.cost)} · Referenz {formatMoney(product.basePrice * loc.priceIndex)}
          </div>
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
          <button className="btn btn-mini" onClick={() => apply(tip)}>
            Tipp {tip.toFixed(2).replace('.', ',')} €
          </button>
          <button
            className="btn btn-mini btn-ghost-danger"
            onClick={() => act((s) => setPrice(s, shop.id, productId, null))}
          >
            Entfernen
          </button>
        </div>
      ) : (
        <div className="price-controls">
          <span className="muted small">Tipp: {tip.toFixed(2).replace('.', ',')} €</span>
          <button className="btn btn-mini btn-primary-outline" onClick={() => apply(tip)}>
            Ins Regal legen
          </button>
        </div>
      )}

      {listed && (
        <div className="product-meta small">
          <span>Marge bei Tipp: {formatMoney(marginAtTip)} pro Stück</span>
        </div>
      )}
      {error && <div className="inline-error small">{error}</div>}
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
  const totalSlots = slotsForShop(shop, state.skills);
  const [confirmClose, setConfirmClose] = useState(false);
  const nextDecor = decorUpgradeCost(shop);
  const canUpgrade = shop.type === 'cart';
  const upgradeBlocked =
    level < SHOP_TYPES.shop.requiredLevel
      ? `Braucht Level ${SHOP_TYPES.shop.requiredLevel}`
      : state.cash < cfg.upgradeCost
        ? `Zu wenig Geld (${formatMoney(cfg.upgradeCost)} nötig)`
        : null;

  return (
    <section className="card shop-card">
      <div className="shop-card-head">
        <div className="shop-title">
          <span className="shop-emoji" aria-hidden="true">{cfg.emoji}</span>
          <div>
            <h2>{shop.name}</h2>
            <p className="muted small">{cfg.label} · {loc.name}</p>
          </div>
        </div>
        <div className={`profit-pill ${preview.profit >= 0 ? 'good' : 'bad'}`}>
          <span className="small">Prognose heute</span>
          <strong>{formatMoney(preview.profit)}</strong>
        </div>
      </div>

      <div className="forecast-grid">
        <div>
          <span className="small muted">Umsatz</span>
          <strong>{formatMoney(preview.revenue)}</strong>
        </div>
        <div>
          <span className="small muted">Wareneinsatz</span>
          <strong>{formatMoney(preview.cogs)}</strong>
        </div>
        <div>
          <span className="small muted">Miete</span>
          <strong>{formatMoney(preview.rent)}</strong>
        </div>
        <div>
          <span className="small muted">Löhne</span>
          <strong>{formatMoney(preview.wages)}</strong>
        </div>
        <div>
          <span className="small muted">Deko-Unterhalt</span>
          <strong>{formatMoney(preview.upkeep)}</strong>
        </div>
        <div>
          <span className="small muted">Gewinn</span>
          <strong className={preview.profit >= 0 ? 'good-text' : 'bad-text'}>{formatMoney(preview.profit)}</strong>
        </div>
      </div>

      <div className="flow-row">
        <span>Besucher <strong>{Math.round(preview.visitors)}</strong></span>
        <span>Nachfrage <strong>{Math.round(preview.demand)}</strong></span>
        <span>Kapazität <strong>{preview.capacity}</strong></span>
        <span>Verkäufe <strong>{Math.round(preview.units)}</strong></span>
      </div>

      {preview.lostUnits > 0.5 && (
        <div className="callout callout-warn">
          <strong>{Math.round(preview.lostUnits)} Kunden gingen leer aus.</strong> Die Nachfrage ist größer als die Kapazität.
          Mehr Personal, mehr Logistik oder ein Ausbau bringt zusätzliche Verkäufe. Oder du erhöhst den Preis.
        </div>
      )}
      {preview.lostUnits <= 0.5 && preview.demand < preview.capacity * 0.9 && (
        <div className="callout callout-info">
          Die Nachfrage ist kleiner als deine Kapazität. Mehr Laufkundschaft am Standort, mehr Appeal (Deko, Verkauf-Skill)
          oder ein etwas niedrigerer Preis bringt mehr Kunden. Ein größerer Betrieb lohnt sich hier erst mit mehr Nachfrage.
        </div>
      )}
      {preview.unstaffed && (
        <div className="callout callout-info">
          Ohne deine Schicht und ohne Personal läuft der Betrieb nur mit 75 % Kapazität. Schalte deine Schicht ein
          (kostet 1 Energie) oder stelle Personal ein.
        </div>
      )}

      <div className="shift-row">
        <label className="switch">
          <input
            type="checkbox"
            checked={shop.ownerWorks}
            onChange={(e) => act((s) => setOwnerWorks(s, shop.id, e.target.checked))}
          />
          <span>
            <strong>Ich arbeite heute hier</strong>
            <span className="muted small block">Kostet 1 Energie, bringt +6 % Appeal und +10 % Kapazität.</span>
          </span>
        </label>
        {shop.ownerWorks && state.energy < 1 && (
          <span className="small warn-text">Keine Energie mehr übrig. Die Schicht fällt heute aus.</span>
        )}
      </div>

      <div className="shop-columns">
        <div className="shop-block">
          <div className="block-head">
            <h3>Sortiment &amp; Preise</h3>
            <span className="pill">{usedSlots} / {totalSlots} Regalplätze</span>
          </div>
          {PRODUCTS.map((p) => (
            <PriceRow key={p.id} shop={shop} productId={p.id} act={act} />
          ))}
          <p className="muted small">
            Jeder Kunde kauft ein Stück. Beliebtere Produkte bekommen mehr Anteil. Zu hohe Preise senken die Nachfrage.
          </p>
        </div>

        <div className="shop-block">
          <div className="block-head">
            <h3>Aufmachung</h3>
            <span className="pill">Stufe {shop.decor} / {cfg.maxDecor}</span>
          </div>
          <div className="decor-dots" aria-hidden="true">
            {Array.from({ length: cfg.maxDecor }).map((_, i) => (
              <span key={i} className={`decor-dot ${i < shop.decor ? 'on' : ''}`} />
            ))}
          </div>
          <p className="small">
            Jede Stufe bringt <strong>+7 % Appeal</strong> und kostet {formatMoney(cfg.upkeepPerDecorLevel)} / Tag Unterhalt.
            Im Appeal steckt auch dein Verkauf-Skill ({(state.skills.sales * 6)} %) und der Service von Personal.
          </p>
          <div className="button-row">
            <button
              className="btn btn-secondary btn-small"
              disabled={nextDecor === null}
              onClick={() => act((s) => upgradeDecor(s, shop.id))}
            >
              {nextDecor === null ? 'Maximal ausgebaut' : `Aufwerten für ${formatMoney(nextDecor)}`}
            </button>
            {shop.decor > 0 && (
              <button className="btn btn-ghost btn-small" onClick={() => act((s) => downgradeDecor(s, shop.id))}>
                Eine Stufe zurück
              </button>
            )}
          </div>

          <div className="block-head block-gap">
            <h3>Personal</h3>
            <span className="pill">{shop.staff.length} / {cfg.maxStaff}</span>
          </div>
          {shop.staff.length === 0 && (
            <p className="muted small">Noch niemand eingestellt. Personal arbeitet jeden Tag automatisch.</p>
          )}
          <ul className="staff-list">
            {shop.staff.map((member) => {
              const tier = getStaffTier(member.tier);
              return (
                <li key={member.id}>
                  <span>
                    <strong>{member.name}</strong> <span className="muted small">{tier.label}</span>
                    <span className="muted small block">
                      {formatMoney(tier.wage)} / Tag · +{tier.capacityBonus} Kapazität · +{Math.round(tier.serviceBonus * 100)} % Service
                    </span>
                  </span>
                  <button className="btn btn-ghost btn-small" onClick={() => act((s) => fireStaff(s, shop.id, member.id))}>
                    Entlassen
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hire-grid">
            {STAFF_TIERS.map((tier) => (
              <button
                key={tier.tier}
                className="btn btn-secondary btn-small hire-btn"
                disabled={shop.staff.length >= cfg.maxStaff}
                onClick={() => act((s) => hireStaff(s, shop.id, tier.tier))}
              >
                {tier.label} einstellen
                <span className="muted small block">
                  {formatMoney(tier.hireCost)} einmalig · {formatMoney(tier.wage)} / Tag
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="shop-footer">
        <div className="shop-footer-left">
          {canUpgrade && (
            <button
              className="btn btn-primary-outline"
              disabled={upgradeBlocked !== null}
              title={upgradeBlocked ?? undefined}
              onClick={() => act((s) => upgradeShopToLaden(s, shop.id))}
            >
              {SHOP_TYPES.shop.emoji} Zum Laden ausbauen ({formatMoney(cfg.upgradeCost)})
            </button>
          )}
          {canUpgrade && upgradeBlocked && <span className="muted small">{upgradeBlocked}</span>}
        </div>
        <div className="shop-footer-right">
          {confirmClose ? (
            <>
              <span className="small">Betrieb wirklich schließen? Es gibt kein Geld zurück.</span>
              <button
                className="btn btn-small btn-danger"
                onClick={() => {
                  act((s) => closeShop(s, shop.id));
                  setConfirmClose(false);
                }}
              >
                Ja, schließen
              </button>
              <button className="btn btn-small btn-ghost" onClick={() => setConfirmClose(false)}>Abbrechen</button>
            </>
          ) : (
            <button className="link-btn danger" onClick={() => setConfirmClose(true)}>Betrieb schließen</button>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Neuer Betrieb                                                       */
/* ------------------------------------------------------------------ */

interface NewShopProps {
  state: GameState;
  act: Act;
  shopLimit: number;
}

function NewShopSection({ state, act, shopLimit }: NewShopProps) {
  const [type, setType] = useState<ShopType>('cart');
  const cfg = SHOP_TYPES[type];
  const level = levelFromXp(state.xp);
  const shopsFull = state.shops.length >= shopLimit;
  const levelTooLow = level < cfg.requiredLevel;

  const estimate = (loc: Location): number => {
    const starterIds = STARTER_PRODUCTS[type];
    const probe: Shop = {
      id: `probe-${loc.id}`,
      name: 'Probe',
      type,
      locationId: loc.id,
      decor: 0,
      prices: Object.fromEntries(starterIds.map((id) => [id, suggestedPrice(getProduct(id), loc)])),
      staff: [],
      ownerWorks: false,
      openedOnDay: state.day,
    };
    const probeState: GameState = { ...state, shops: [...state.shops, probe] };
    return simulateShopDay(probeState, probe, { ownerWorked: state.energy > 0 }).profit;
  };

  return (
    <section className="card new-shop-card">
      <div className="section-head">
        <h2>Neuen Betrieb eröffnen</h2>
        <span className="pill">{state.shops.length} / {shopLimit} Betriebe</span>
      </div>

      <div className="type-switch">
        {(['cart', 'shop'] as ShopType[]).map((t) => {
          const c = SHOP_TYPES[t];
          return (
            <button
              key={t}
              className={`type-option ${type === t ? 'active' : ''}`}
              onClick={() => setType(t)}
            >
              <span className="type-emoji" aria-hidden="true">{c.emoji}</span>
              <span>
                <strong>{c.label}</strong>
                <span className="muted small block">
                  {formatMoney(c.setupCost)} · {c.baseCapacity} Kapazität · {c.baseSlots} Regale · ab Level {c.requiredLevel}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {shopsFull && (
        <div className="callout callout-info">
          Du hast die maximale Zahl an Betrieben für Level {level} erreicht. Ab Level 5 sind zwei Betriebe erlaubt, ab Level 8 drei.
        </div>
      )}
      {!shopsFull && levelTooLow && (
        <div className="callout callout-info">
          {cfg.label} braucht Charakterlevel {cfg.requiredLevel}. Verdiene XP mit Aufträgen und deinem ersten Kramstand.
        </div>
      )}

      <div className="location-grid">
        {LOCATIONS.map((loc) => {
          const occupied = state.shops.find((s) => s.locationId === loc.id);
          const tooPoor = state.cash < cfg.setupCost;
          const disabledReason = shopsFull
            ? 'Maximale Betriebszahl erreicht'
            : levelTooLow
              ? `Braucht Level ${cfg.requiredLevel}`
              : occupied
                ? 'Hier hast du schon einen Betrieb'
                : tooPoor
                  ? 'Nicht genug Geld'
                  : null;
          const est = estimate(loc);
          return (
            <article key={loc.id} className={`location-card ${occupied ? 'occupied' : ''}`}>
              <div className="location-head">
                <h3>{loc.name}</h3>
                {occupied && <span className="pill">Dein Betrieb</span>}
              </div>
              <p className="muted small">{loc.blurb}</p>
              <dl className="location-stats">
                <div><dt>Laufkundschaft</dt><dd>{loc.footTraffic}</dd></div>
                <div><dt>Miete / Tag</dt><dd>{formatMoney(loc.rent)}</dd></div>
                <div><dt>Preisniveau</dt><dd>{Math.round(loc.priceIndex * 100)} %</dd></div>
                <div><dt>Konkurrenz</dt><dd>{loc.competition.toFixed(1)}</dd></div>
              </dl>
              <div className="location-foot">
                <span className="small">
                  Prognose <strong className={est >= 0 ? 'good-text' : 'bad-text'}>{formatMoney(est)}</strong> / Tag
                </span>
                <button
                  className="btn btn-small btn-primary"
                  disabled={disabledReason !== null}
                  title={disabledReason ?? undefined}
                  onClick={() => act((s) => openShop(s, type, loc.id))}
                >
                  Eröffnen
                </button>
              </div>
              {disabledReason && <span className="muted small block disabled-reason">{disabledReason}</span>}
            </article>
          );
        })}
      </div>
      <p className="muted small">
        Prognose bei Startpreisen (Tipp-Preise), ohne Deko und Personal. Miete und Nachfrage hängen vom Standort ab.
      </p>
    </section>
  );
}
