import { useEffect, useState } from 'react';
import { BRANCH, BRANCH_MANAGERS, PRODUCTS } from '../game/data';
import {
  formatMoney,
  formatPrice,
  getBranchProfile,
  getLocation,
  getProduct,
  previewShopToday,
  suggestedPrice,
} from '../game/engine';
import type { Act } from '../game/actions';
import type { GameState, Shop } from '../game/types';
import type { MainTab, SubTab } from '../navigation';
import { HelpLink } from './Encyclopedia';

interface Props {
  state: GameState;
  act: Act;
  onNavigate: (main: MainTab, sub?: SubTab) => void;
}

/** D1: Filialleitung. Der zweite und dritte Betrieb läuft mit drei Leitplanken und Ausnahme-Karten. */
export function BranchPanel({ state, act, onNavigate }: Props) {
  const cards = state.branchCards ?? [];
  const eligible = state.shops
    .map((shop, index) => ({ shop, index }))
    .filter(({ index }) => index > 0);

  return (
    <div className="stack">
      {cards.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <h2>Ausnahme-Karten</h2>
            <span className="muted small">{cards.length === 1 ? '1 Karte offen' : `${cards.length} Karten offen`}</span>
          </div>
          <p className="muted small">
            Bezahlen kostet sofort Geld. Ohne Bezahlen gilt die Wirkung beim nächsten Tagesabschluss.
          </p>
          {cards.map((card) => (
            <article key={card.id} className="job-card branch-card">
              <div className="job-branch">{card.shopName} · Tag {card.createdOnDay}</div>
              <h3>{card.title}</h3>
              <p className="muted small">{card.text}</p>
              <div className="actions">
                {card.options.map((option) => (
                  <button
                    key={option.id}
                    className="btn btn-secondary btn-mini"
                    onClick={() => act({ type: 'resolveBranchCard', cardId: card.id, optionId: option.id })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {card.options.some((o) => o.effect) && (
                <p className="muted small">
                  {card.options
                    .filter((o) => o.effect)
                    .map((o) => `${o.label}: ${o.effect!.label}`)
                    .join(' · ')}
                </p>
              )}
            </article>
          ))}
        </section>
      )}

      <section className="panel">
        <h2>Filialleitung</h2>
        <p className="muted">
          Für den zweiten und dritten Betrieb stellst du eine Leitung ein. Du gibst Preisniveau, Sortiment (bis{' '}
          {BRANCH.maxProducts} Produkte) und Lagerbudget vor. Pro Tag kommen 1–2 Ausnahme-Karten.
        </p>
        {eligible.length === 0 && (
          <div className="warn-line">
            Eine Filialleitung braucht einen zweiten Betrieb. Ab Charakterlevel 5 darfst du einen zweiten Betrieb eröffnen.
            {state.shops.length === 1 ? (
              <>
                {' '}
                <button className="link-btn" onClick={() => onNavigate('business', 'sales')}>
                  Zu den Geschäften
                </button>
              </>
            ) : null}
          </div>
        )}
        <div className="actions">
          <HelpLink section="branch" label="Mehr zur Filialleitung" />
        </div>
      </section>

      {eligible.map(({ shop, index }) => (
        <BranchShopCard key={shop.id} state={state} shop={shop} rank={index === 1 ? 'Zweiter' : 'Dritter'} act={act} />
      ))}
    </div>
  );
}

function BranchShopCard({
  state,
  shop,
  rank,
  act,
}: {
  state: GameState;
  shop: Shop;
  rank: string;
  act: Act;
}) {
  const loc = getLocation(shop.locationId);
  const manager = shop.manager ?? null;
  const preview = previewShopToday(state, shop);
  const pendingCards = (state.branchCards ?? []).filter((c) => c.shopId === shop.id).length;

  const [priceLevel, setPriceLevel] = useState(manager?.priceLevel ?? 100);
  const [products, setProducts] = useState<string[]>(manager?.products ?? []);
  const [budget, setBudget] = useState(String(manager?.stockBudget ?? BRANCH.defaultBudget[shop.type]));

  useEffect(() => {
    setPriceLevel(manager?.priceLevel ?? 100);
    setProducts(manager?.products ?? []);
    setBudget(String(manager?.stockBudget ?? BRANCH.defaultBudget[shop.type]));
  }, [shop.id, manager?.priceLevel, manager?.stockBudget, manager?.products, shop.type]);

  const toggleProduct = (id: string) => {
    setProducts((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= BRANCH.maxProducts) return prev;
      return [...prev, id];
    });
  };

  const budgetNumber = Number(budget.replace(',', '.'));
  const budgetValid =
    Number.isFinite(budgetNumber) && budgetNumber >= BRANCH.budgetMin && budgetNumber <= BRANCH.budgetMax;
  const sortedProducts = [...products].sort().join(',');
  const savedProducts = [...(manager?.products ?? [])].sort().join(',');
  const changed = manager
    ? priceLevel !== manager.priceLevel || sortedProducts !== savedProducts || budgetNumber !== manager.stockBudget
    : false;

  return (
    <article className="panel shop-card">
      <div className="shop-head">
        <div>
          <h2>{shop.name}</h2>
          <div className="muted small">
            {manager
              ? `Filiale · ${getBranchProfile(manager.profileId).name}`
              : `${rank} Betrieb · ${loc.name} · noch ohne Leitung`}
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
        <span>{preview.budgetLimited ? 'Lagerbudget bremst' : manager ? 'Filialleitung führt' : 'Ohne Leitung'}</span>
      </div>

      {manager && preview.lostUnits > 0.5 && (
        <div className="warn-line">
          {preview.budgetLimited
            ? `Das Lagerbudget ist zu knapp: ${Math.round(preview.lostUnits)} Verkäufe blieben liegen.`
            : `${Math.round(preview.lostUnits)} Verkäufe blieben liegen, weil die Kapazität nicht reichte.`}
        </div>
      )}

      {!manager ? (
        <div className="subsection">
          <div className="subsection-head">
            <h3>Leitung einstellen</h3>
            <span className="muted small">Kasse: {formatMoney(state.cash)}</span>
          </div>
          {BRANCH_MANAGERS.map((profile) => (
            <div key={profile.id} className="row">
              <div>
                <div className="row-title">{profile.name}</div>
                <div className="muted small">Stärke: {profile.strength}</div>
                <div className="muted small">Schwäche: {profile.weakness}</div>
                <div className="muted small">
                  Einstellung {formatMoney(profile.hireCost)}, Lohn {formatMoney(profile.wage)} pro Tag
                </div>
              </div>
              <button
                className="btn btn-secondary btn-mini"
                disabled={state.cash < profile.hireCost}
                onClick={() => act({ type: 'hireBranchManager', shopId: shop.id, profileId: profile.id })}
              >
                Einstellen ({formatMoney(profile.hireCost)})
              </button>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="subsection">
            <div className="subsection-head">
              <h3>Leitplanken</h3>
              <span className="muted small">
                {pendingCards === 0
                  ? 'Keine offenen Karten'
                  : pendingCards === 1
                    ? '1 offene Karte'
                    : `${pendingCards} offene Karten`}
              </span>
            </div>
            <p className="muted small">
              {getBranchProfile(manager.profileId).name}: Stärke: {getBranchProfile(manager.profileId).strength} Schwäche:{' '}
              {getBranchProfile(manager.profileId).weakness} Lohn {formatMoney(getBranchProfile(manager.profileId).wage)} pro Tag.
            </p>
            {manager.oneDay && (
              <div className="warn-line">Für den nächsten Tagesabschluss: {manager.oneDay.label}</div>
            )}

            <div className="slider-row">
              <label htmlFor={`branch-price-${shop.id}`}>Preisniveau</label>
              <input
                id={`branch-price-${shop.id}`}
                type="range"
                min={BRANCH.priceLevelMin}
                max={BRANCH.priceLevelMax}
                step={BRANCH.priceLevelStep}
                value={priceLevel}
                onChange={(e) => setPriceLevel(Number(e.target.value))}
              />
              <span className="slider-value">{priceLevel} %</span>
            </div>

            <div className="welt-form">
              {PRODUCTS.map((product) => {
                const checked = products.includes(product.id);
                const full = !checked && products.length >= BRANCH.maxProducts;
                return (
                  <label key={product.id} className="welt-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={full}
                      onChange={() => toggleProduct(product.id)}
                      aria-label={`Sortiment ${product.name}`}
                    />
                    <span className="small">{product.name}</span>
                  </label>
                );
              })}
            </div>

            <div className="welt-form">
              <label className="welt-field">
                <span className="muted small">Lagerbudget pro Tag (€)</span>
                <input
                  className="welt-input welt-input-small"
                  inputMode="decimal"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  aria-label="Lagerbudget"
                />
              </label>
              <span className="muted small">
                {BRANCH.budgetMin} bis {BRANCH.budgetMax} €. Das Budget begrenzt den Wareneinkauf pro Tag.
              </span>
            </div>
            {!budgetValid && (
              <div className="inline-error small">
                Das Lagerbudget muss zwischen {formatMoney(BRANCH.budgetMin)} und {formatMoney(BRANCH.budgetMax)} liegen.
              </div>
            )}

            <div className="actions">
              <button
                className="btn btn-primary btn-mini"
                disabled={!changed || products.length === 0 || !budgetValid}
                onClick={() =>
                  act({
                    type: 'updateBranch',
                    shopId: shop.id,
                    priceLevel,
                    productIds: products,
                    stockBudget: budgetNumber,
                  })
                }
              >
                Leitplanken speichern
              </button>
              <button className="btn btn-ghost btn-mini" onClick={() => act({ type: 'fireBranchManager', shopId: shop.id })}>
                Filialleitung entlassen
              </button>
            </div>
          </div>

          <div className="subsection">
            <div className="subsection-head">
              <h3>So führt die Filiale gerade</h3>
              <span className="muted small">
                Preisniveau {manager.priceLevel} % · Lagerbudget {formatMoney(manager.stockBudget)}/Tag
              </span>
            </div>
            {manager.products.map((id) => {
              const product = getProduct(id);
              return (
                <div key={id} className="row">
                  <span>{product.name}</span>
                  <span className="small">
                    {formatPrice(shop.prices[id] ?? 0)} · Tipp-Preis {formatPrice(suggestedPrice(product, loc))}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </article>
  );
}
