import { useState } from 'react';
import {
  APARTMENT,
  APARTMENT_STAFF_TIERS,
  COMPANY_WORK,
  LOCATIONS,
  ONBOARDING_STEPS,
  SHOP_TYPES,
  STAT_DEFS,
  STAT_MAX,
  STAT_STEP,
} from '../game/data';
import {
  apartmentSlots,
  apartmentUpgradeCost,
  apartmentWagePerDay,
  cityPulseForDay,
  formatMoney,
  getApartmentStaffTier,
  getLocation,
  getProduct,
  hasProductInShop,
  levelFromXp,
  maxShops,
  previewShopToday,
  selfDeliveryCost,
  weeklyProjectDone,
  weeklyProjectForDay,
  xpProgress,
} from '../game/engine';
import type { GameState, SkillId } from '../game/types';
import type { Act } from '../game/actions';
import type { MarketStock } from '../game/market';
import type { MainTab, SubTab, Tab } from '../navigation';

interface HomeProps {
  state: GameState;
  stock: MarketStock;
  hint: string;
  onGo: (tab: Tab) => void;
  onNavigate: (main: MainTab, sub: SubTab) => void;
  onboarding: { title: string; tab: Tab } | null;
  onSkipOnboarding: () => void;
}

function stockSummary(stock: MarketStock): { rows: { productId: string; name: string; category: string; quantity: number; value: number }[]; units: number; value: number } {
  const rows = Object.entries(stock)
    .filter(([, quantity]) => quantity > 0)
    .map(([productId, quantity]) => {
      const product = getProduct(productId);
      return {
        productId,
        name: product.name,
        category: product.category,
        quantity,
        value: Math.round(quantity * product.cost * 100) / 100,
      };
    });
  const units = rows.reduce((sum, row) => sum + row.quantity, 0);
  const value = Math.round(rows.reduce((sum, row) => sum + row.value, 0) * 100) / 100;
  return { rows, units, value };
}

/* ------------------------------------------------------------------ */
/* Zentrale · Start (Homepage mit klickbaren Kacheln)                  */
/* ------------------------------------------------------------------ */

export function HomeStart({ state, stock, hint, onGo, onNavigate, onboarding, onSkipOnboarding }: HomeProps) {
  const level = levelFromXp(state.xp);
  const limit = maxShops(state);
  const previews = state.shops.map((shop) => ({ shop, res: previewShopToday(state, shop) }));
  const forecastProfit = previews.reduce((sum, p) => sum + p.res.profit, 0);
  const apt = state.apartment;
  const slots = apartmentSlots(apt.level);
  const stockInfo = stockSummary(stock);

  return (
    <div className="stack home">
      {onboarding && (
        <section className="panel onboarding">
          <div className="panel-head">
            <h2>Erste Schritte</h2>
            <button className="link-btn" onClick={onSkipOnboarding}>Ausblenden</button>
          </div>
          <ol className="step-list">
            {ONBOARDING_STEPS.map((step, index) => {
              const done = index < state.onboardingStep;
              const current = index === state.onboardingStep;
              return (
                <li key={step.title} className={`step-row ${done ? 'step-done' : ''} ${current ? 'step-current' : ''}`}>
                  <span className="step-mark" aria-hidden="true">{done ? '✓' : index + 1}</span>
                  <span>{step.title}</span>
                  {done && <span className="step-state">Erledigt</span>}
                </li>
              );
            })}
          </ol>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => onGo(onboarding.tab)}>
              Weiter: {onboarding.title}
            </button>
          </div>
        </section>
      )}

      <section className="hint-panel">
        <div className="hint-label">Nächster Schritt</div>
        <p className="hint-text">{hint}</p>
        <div className="actions">
          {state.shops.length === 0 && (
            <>
              <button className="btn btn-primary" onClick={() => onGo('jobs')}>Aufträge ansehen</button>
              <button className="btn btn-secondary" onClick={() => onGo('shops')}>Betrieb eröffnen</button>
            </>
          )}
          {state.shops.length > 0 && (
            <>
              <button className="btn btn-primary" onClick={() => onGo('shops')}>Geschäfte verwalten</button>
              {state.skillPoints > 0 && (
                <button className="btn btn-secondary" onClick={() => onGo('character')}>
                  Werkzeug freischalten
                </button>
              )}
            </>
          )}
        </div>
      </section>

      <section aria-label="Dein Unternehmen">
        <div className="site-tiles-head">
          <h2>Dein Unternehmen</h2>
          <span className="muted small">Tippe auf einen Bereich, um ihn zu öffnen.</span>
        </div>
        <div className="site-tiles">
          <button
            type="button"
            className="site-tile"
            aria-label="Figur öffnen: Freelancer"
            onClick={() => onNavigate('freelance', 'jobs')}
          >
            <span className="tile-label">Du</span>
            <span className="tile-title">{state.playerName}</span>
            <span className="tile-sub">Level {level} · {state.companyShifts} {state.companyShifts === 1 ? 'Schicht' : 'Schichten'} im Unternehmen</span>
            <span className="tile-link">Freelancer öffnen</span>
          </button>

          <button
            type="button"
            className="site-tile"
            aria-label="Appartement öffnen: Personal und Stats"
            onClick={() => onNavigate('team', 'staff')}
          >
            <span className="tile-label">Wohnen</span>
            <span className="tile-title">Appartement</span>
            <span className="tile-sub">
              Stufe {apt.level} · {APARTMENT.levelLabels[apt.level - 1]} · {apt.staff.length}/{slots} Personal
            </span>
            <span className="tile-link">Personal &amp; Stats öffnen</span>
          </button>

          <button
            type="button"
            className="site-tile"
            aria-label="HQ öffnen: Übersicht"
            onClick={() => onNavigate('home', 'hq')}
          >
            <span className="tile-label">Firma</span>
            <span className="tile-title">HQ</span>
            <span className="tile-sub">
              Firmenzentrale · Prognose {formatMoney(forecastProfit)} · {state.shops.length}/{limit} Betriebe
            </span>
            <span className="tile-link">Übersicht öffnen</span>
          </button>

          <button
            type="button"
            className="site-tile"
            aria-label="Geschäfte öffnen: Verkauf und Produktion"
            onClick={() => onNavigate('business', 'sales')}
          >
            <span className="tile-label">Verkauf &amp; Produktion</span>
            <span className="tile-title">Geschäfte</span>
            <span className="tile-sub">
              {state.shops.length} {state.shops.length === 1 ? 'Betrieb' : 'Betriebe'} · Ladenstraße
            </span>
            <span className="tile-link">Geschäfte öffnen</span>
          </button>

          <button
            type="button"
            className="site-tile"
            aria-label="Lager öffnen"
            onClick={() => onNavigate('home', 'warehouse')}
          >
            <span className="tile-label">Vorrat</span>
            <span className="tile-title">Lager</span>
            <span className="tile-sub">
              {stockInfo.units} Stück · {formatMoney(stockInfo.value)} Einkaufswert
            </span>
            <span className="tile-link">Lager öffnen</span>
          </button>

          <button
            type="button"
            className="site-tile"
            aria-label="Weltmarkt öffnen: Markt"
            onClick={() => onNavigate('market', 'worldmarket')}
          >
            <span className="tile-label">Handel</span>
            <span className="tile-title">Weltmarkt</span>
            <span className="tile-sub">Angebote, Käufe und Spieler in der geteilten Welt</span>
            <span className="tile-link">Markt öffnen</span>
          </button>
        </div>
      </section>

      {state.shops.length === 0 && (
        <section className="panel">
          <h2>Deine erste Woche</h2>
          <ol className="steps">
            <li>
              <strong>Startkapital verdienen.</strong> Erledige Aufträge auf dem Auftragsbrett. Sie kosten Fokus und bringen Geld und XP.
              Ein Kramstand kostet {formatMoney(SHOP_TYPES.cart.setupCost)}.
            </li>
            <li>
              <strong>Kramstand eröffnen.</strong> Wähle einen Standort. Günstige Lagen wie der Wochenmarkt sind für den Anfang ideal.
            </li>
            <li>
              <strong>Im Unternehmen arbeiten.</strong> Mit einem eigenen Betrieb kannst du Fokus in Verkauf und Logistik trainieren.
              Im Appartement stellst du Personal ein, das jeden Tag weiter trainiert.
            </li>
            <li>
              <strong>Aufsteigen.</strong> Mit Level 3 kannst du einen Kramstand zum Laden ausbauen. Ab Level 5 öffnet sich ein zweiter Betrieb.
            </li>
          </ol>
          <p className="muted small">
            Du startest mit {formatMoney(300)} und 4 Fokus. Jeder Tag endet mit einem Bericht. Du kannst so viele Tage spielen, wie du willst.
          </p>
        </section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gemeinsame Bausteine                                                */
/* ------------------------------------------------------------------ */

function CompanyWorkCard({ state, act }: { state: GameState; act: Act }) {
  return (
    <div className="company-work">
      <div>
        <div className="row-title">Im Unternehmen arbeiten</div>
        <p className="muted small">
          Kostet 1 Fokus. Bringt +{COMPANY_WORK.xp} XP und Training für Verkauf (+{COMPANY_WORK.training.sales}) und
          Logistik (+{COMPANY_WORK.training.logistics}).
        </p>
        {state.lastWork && (
          <p className="small work-result">
            Zuletzt gearbeitet: +{state.lastWork.training.sales ?? 0} Verkauf, +{state.lastWork.training.logistics ?? 0} Logistik,
            +{state.lastWork.xp} XP
            {state.lastWork.statGains.length > 0
              ? ` · Aufstieg: ${state.lastWork.statGains
                  .map((g) => `${STAT_DEFS.find((d) => d.id === g.stat)?.label ?? g.stat} ${g.from} → ${g.to}`)
                  .join(', ')}`
              : ''}
          </p>
        )}
        {state.shops.length === 0 && (
          <p className="muted small">Du brauchst zuerst einen eigenen Betrieb. Eröffne einen Kramstand unter Geschäfte.</p>
        )}
        {state.shops.length > 0 && state.focus < 1 && (
          <p className="muted small">Kein Fokus übrig. Der nächste Punkt kommt nach 30 Minuten.</p>
        )}
      </div>
      <button
        className="btn btn-primary btn-mini"
        disabled={state.shops.length === 0 || state.focus < 1}
        onClick={() => act({ type: 'workInCompany' })}
      >
        Arbeiten (1 Fokus)
      </button>
    </div>
  );
}

function StatList({ state }: { state: GameState }) {
  return (
    <ul className="stat-list">
      {STAT_DEFS.map((def) => {
        const value = state.stats[def.id];
        const prog = state.training[def.id];
        const maxed = value >= STAT_MAX;
        const percent = maxed ? 100 : Math.round((prog / STAT_STEP) * 100);
        return (
          <li key={def.id} className="stat-row">
            <div className="stat-row-head">
              <span className="stat-name">{def.label}</span>
              <span className="stat-num">{value}</span>
            </div>
            <div
              className="meter meter-slim"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={STAT_STEP}
              aria-valuenow={maxed ? STAT_STEP : prog}
              aria-label={`Training ${def.label}`}
            >
              <div className="meter-fill" style={{ width: `${percent}%` }} />
            </div>
            <div className="muted small">
              {maxed ? 'Maximum erreicht. ' : `Training ${prog} / ${STAT_STEP} bis Stufe ${value + 1}. `}
              {def.effect}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Zentrale · HQ-Übersicht mit mehreren Untersektionen                 */
/* ------------------------------------------------------------------ */

export function HqOverview({ state, act, onGo }: { state: GameState; act: Act; onGo: (tab: Tab) => void }) {
  const pulse = cityPulseForDay(state.day);
  const weekly = weeklyProjectForDay(state.day);
  const weeklyDone = weeklyProjectDone(state);
  const projectProduct = getProduct(weekly.project.productId);
  const selfCost = selfDeliveryCost(weekly.project);
  const selfNet = Math.round((weekly.project.rewardCash - selfCost) * 100) / 100;
  const partnerNet = Math.round((weekly.project.rewardCash - weekly.project.partnerCost) * 100) / 100;
  const canSelf = hasProductInShop(state, projectProduct.id);
  const previews = state.shops.map((shop) => ({ shop, res: previewShopToday(state, shop) }));
  const forecastProfit = previews.reduce((sum, p) => sum + p.res.profit, 0);
  const lastReport = state.history[0];
  const level = levelFromXp(state.xp);
  const limit = maxShops(state);
  const progress = xpProgress(state.xp);

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Übersicht</h2>
            <div className="muted small">Firmenzentrale von {state.playerName} · Tag {state.day}</div>
          </div>
          <span className="site-tag">HQ</span>
        </div>
        <div className="hq-numbers">
          <div className="hq-number">
            <span className="stat-label">Prognose heute</span>
            <span className={`stat-value ${forecastProfit >= 0 ? 'good' : 'bad'}`}>{formatMoney(forecastProfit)}</span>
          </div>
          <div className="hq-number">
            <span className="stat-label">Betriebe</span>
            <span className="stat-value">{state.shops.length} / {limit}</span>
          </div>
          <div className="hq-number">
            <span className="stat-label">Level {level}</span>
            <span className="stat-value stat-value-small">{progress.current} / {progress.needed} XP</span>
          </div>
          <div className="hq-number">
            <span className="stat-label">Gewinn gesamt</span>
            <span className={`stat-value ${state.totalProfit < 0 ? 'bad' : ''}`}>{formatMoney(state.totalProfit)}</span>
          </div>
        </div>
        <CompanyWorkCard state={state} act={act} />
        <div className="actions">
          <button className="btn btn-secondary btn-mini" onClick={() => onGo('shops')}>Geschäfte verwalten</button>
          <button className="btn btn-secondary btn-mini" onClick={() => onGo('jobs')}>Aufträge</button>
        </div>
      </section>

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <h2>Stadtpuls</h2>
            <span className="muted small">
              {pulse.activeToday ? 'Heute' : `Tag ${pulse.eventDay}, in ${pulse.daysUntil} ${pulse.daysUntil === 1 ? 'Tag' : 'Tagen'}`}
            </span>
          </div>
          <div className="row">
            <div>
              <div className="row-title">{pulse.event.name}</div>
              <div className="muted small">{pulse.event.description}</div>
              <div className="muted small">
                Standorte: {pulse.event.locationIds.map((id) => getLocation(id).name).join(', ')}. Dort: 30 % mehr Kundenstrom,
                anderer Kundenmix, Aufträge +{formatMoney(pulse.event.jobBonusPay)} und +{pulse.event.jobBonusXp} XP.
              </div>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Wochenprojekt</h2>
            <span className="muted small">Frist: Tag {weekly.deadlineDay}</span>
          </div>
          {weeklyDone ? (
            <div className="row">
              <div>
                <div className="row-title">{weekly.project.title}: erledigt</div>
                <div className="muted small">
                  {state.weeklyProject?.mode === 'self' ? 'Selbst geliefert.' : 'Über einen Partner geliefert.'} Nächste Woche kommt ein neues Projekt.
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="row">
                <div>
                  <div className="row-title">{weekly.project.title}</div>
                  <div className="muted small">{weekly.project.description}</div>
                  <div className="muted small">
                    Bedarf: {weekly.project.units} × {projectProduct.name} ({formatMoney(projectProduct.cost)} Einkauf pro Stück).
                    Die Stadt zahlt {formatMoney(weekly.project.rewardCash)}.
                  </div>
                </div>
              </div>
              <div className="actions">
                <button
                  className="btn btn-secondary btn-mini"
                  disabled={!canSelf}
                  onClick={() => act({ type: 'deliverWeekly', mode: 'self' })}
                >
                  Selbst liefern: +{formatMoney(selfNet)} (Einkauf {formatMoney(selfCost)}), +{weekly.project.rewardXp} XP
                </button>
                <button
                  className="btn btn-secondary btn-mini"
                  onClick={() => act({ type: 'deliverWeekly', mode: 'partner' })}
                >
                  Partner beauftragen: +{formatMoney(partnerNet)} (kostet {formatMoney(weekly.project.partnerCost)}), +{weekly.project.partnerXp} XP
                </button>
              </div>
              <div className="muted small">
                {canSelf
                  ? 'Du hast die Ware selbst im Sortiment. Das bringt mehr Gewinn und mehr XP als ein Partner.'
                  : `Selbst liefern geht erst, wenn ${projectProduct.name} in einem deiner Betriebe im Regal liegt.`}
              </div>
            </>
          )}
        </section>
      </div>

      <div className="two-col">
        <section className="panel">
          <h2>Letzte Abrechnung</h2>
          {lastReport ? (
            <>
              <div className="row">
                <span>Tag {lastReport.day}</span>
                <strong className={lastReport.totalProfit >= 0 ? 'good' : 'bad'}>{formatMoney(lastReport.totalProfit)}</strong>
              </div>
              <div className="row">
                <span>Umsatz</span>
                <span>{formatMoney(lastReport.totalRevenue)}</span>
              </div>
              <div className="row">
                <span>Aufträge</span>
                <span>{formatMoney(lastReport.jobIncome)}</span>
              </div>
              {(lastReport.apartmentWages ?? 0) > 0 && (
                <div className="row">
                  <span>Personal Appartement</span>
                  <span>-{formatMoney(lastReport.apartmentWages ?? 0)}</span>
                </div>
              )}
              <div className="row">
                <span>Kasse danach</span>
                <span>{formatMoney(lastReport.cashAfter)}</span>
              </div>
              <div className="row">
                <span>Erfahrung</span>
                <span>+{lastReport.xpGained} XP</span>
              </div>
            </>
          ) : (
            <p className="muted">
              Noch keine Abrechnung. Schließe deinen ersten Tag ab, um Umsatz, Kosten und Gewinn zu sehen.
            </p>
          )}
        </section>

        <section className="panel">
          <h2>Dein Fortschritt</h2>
          <div className="row">
            <span>Level</span>
            <strong>{level}</strong>
          </div>
          <div className="row">
            <span>Nächste Stufe</span>
            <span>{progress.current} / {progress.needed} XP</span>
          </div>
          <div className="row">
            <span>Betriebe</span>
            <span>{state.shops.length} / {limit}</span>
          </div>
          <div className="row">
            <span>Erledigte Aufträge</span>
            <span>{state.jobsDone}</span>
          </div>
          <div className="row">
            <span>Schichten im Unternehmen</span>
            <span>{state.companyShifts}</span>
          </div>
          <div className="row">
            <span>Gewinn gesamt</span>
            <span>{formatMoney(state.totalProfit)}</span>
          </div>
          {state.dailyGoal && (
            <div className="row">
              <span>Tagesziel</span>
              <span>{state.dailyGoal.label}</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Zentrale · Ladenstraße                                              */
/* ------------------------------------------------------------------ */

export function StreetPage({ state, onGo }: { state: GameState; onGo: (tab: Tab) => void }) {
  const limit = maxShops(state);
  const previews = state.shops.map((shop) => ({ shop, res: previewShopToday(state, shop) }));
  const previewByShop = new Map(previews.map((p) => [p.shop.id, p.res]));
  const spots = LOCATIONS.map((loc) => ({
    loc,
    shops: state.shops.filter((s) => s.locationId === loc.id),
  })).filter((entry) => entry.shops.length > 0);

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Ladenstraße</h2>
            <div className="muted small">
              {state.shops.length} von {limit} Betrieben an {spots.length} {spots.length === 1 ? 'Standort' : 'Standorten'}
            </div>
          </div>
          <button className="link-btn" onClick={() => onGo('shops')}>Geschäfte verwalten</button>
        </div>
        {state.shops.length === 0 ? (
          <div className="street-empty">
            <p className="muted">
              In deiner Ladenstraße steht noch kein Betrieb. Ein Kramstand kostet {formatMoney(SHOP_TYPES.cart.setupCost)} und
              braucht keinen Abschluss.
            </p>
            <button className="btn btn-secondary btn-mini" onClick={() => onGo('shops')}>
              Ersten Betrieb eröffnen
            </button>
          </div>
        ) : (
          <div className="street">
            {spots.map(({ loc, shops }) => (
              <div key={loc.id} className="street-spot">
                <div className="spot-label">
                  <span className="spot-name">{loc.name}</span>
                  <span className="muted small">
                    Miete {formatMoney(loc.rent)}/Tag · {loc.blurb}
                  </span>
                </div>
                <div className="street-units">
                  {shops.map((shop) => {
                    const res = previewByShop.get(shop.id)!;
                    return (
                      <article key={shop.id} className="shop-unit">
                        <div className="unit-type">{SHOP_TYPES[shop.type].label}</div>
                        <h3 className="unit-name">{shop.name}</h3>
                        <div className={`unit-profit ${res.profit >= 0 ? 'good' : 'bad'}`}>
                          {formatMoney(res.profit)} <span className="unit-profit-sub">heute</span>
                        </div>
                        <div className="muted small">
                          {Math.round(res.units)} / {res.capacity} Verkäufe · Zufriedenheit {res.satisfaction} %
                        </div>
                        <div className="muted small">
                          {shop.staff.length} Personal · {shop.ownerWorks ? 'Du arbeitest mit' : 'ohne eigene Schicht'}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="actions">
          <button className="btn btn-secondary btn-mini" onClick={() => onGo('shops')}>Geschäfte öffnen</button>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Zentrale · Lager                                                    */
/* ------------------------------------------------------------------ */

export function WarehousePage({ stock, onGo }: { stock: MarketStock; onGo: (tab: Tab) => void }) {
  const stockInfo = stockSummary(stock);
  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Lager</h2>
            <div className="muted small">
              Handelsware für den Markt · {stockInfo.units} Stück · Einkaufswert {formatMoney(stockInfo.value)}
            </div>
          </div>
          <button className="link-btn" onClick={() => onGo('welt')}>Zum Markt</button>
        </div>
        {stockInfo.rows.length === 0 ? (
          <p className="muted">
            Das Lager ist leer. Kaufe Ware auf dem Markt oder stelle eigene Ware ein, dann liegt sie hier.
          </p>
        ) : (
          <table className="stock-table">
            <thead>
              <tr>
                <th>Ware</th>
                <th className="num">Menge</th>
                <th className="num">Einkaufswert</th>
              </tr>
            </thead>
            <tbody>
              {stockInfo.rows.map((row) => (
                <tr key={row.productId}>
                  <td>
                    {row.name}
                    <span className="muted small"> · {row.category}</span>
                  </td>
                  <td className="num">{row.quantity}</td>
                  <td className="num">{formatMoney(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="actions">
          <button className="btn btn-secondary btn-mini" onClick={() => onGo('welt')}>Zum Markt</button>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Personal · Personal & Stats                                         */
/* ------------------------------------------------------------------ */

export function ApartmentStaffPage({
  state,
  act,
  onNavigate,
}: {
  state: GameState;
  act: Act;
  onNavigate: (main: MainTab, sub: SubTab) => void;
}) {
  const [hireStat, setHireStat] = useState<SkillId>('sales');
  const [hireTier, setHireTier] = useState<1 | 2 | 3>(1);
  const apt = state.apartment;
  const slots = apartmentSlots(apt.level);
  const aptWage = apartmentWagePerDay(apt);
  const hireTierCfg = getApartmentStaffTier(hireTier);
  const hireStatDef = STAT_DEFS.find((s) => s.id === hireStat)!;
  const hireBlocked = apt.staff.length >= slots || state.cash < hireTierCfg.hireCost;

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Personal &amp; Stats</h2>
            <div className="muted small">
              Appartement Stufe {apt.level} · {APARTMENT.levelLabels[apt.level - 1]} · {state.playerName}
            </div>
          </div>
          <button className="link-btn" onClick={() => onNavigate('team', 'apartments')}>Appartements kaufen</button>
        </div>
        <StatList state={state} />
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Personal im Appartement</h2>
          <span className="muted small">
            {apt.staff.length} / {slots} Plätze{aptWage > 0 ? ` · Lohn ${formatMoney(aptWage)} pro Tag` : ''}
          </span>
        </div>
        {apt.staff.length === 0 ? (
          <p className="muted small">
            Noch kein Personal. Stelle jemanden ein, damit jeden Tag eine Fähigkeit trainiert wird.
          </p>
        ) : (
          <ul className="apt-staff">
            {apt.staff.map((member) => {
              const tierCfg = getApartmentStaffTier(member.tier);
              const statLabel = STAT_DEFS.find((d) => d.id === member.stat)?.label ?? member.stat;
              return (
                <li key={member.id} className="apt-staff-row">
                  <div>
                    <span className="row-title">{member.name}</span>
                    <span className="muted small">
                      {' '}
                      · {tierCfg.label} · {statLabel} · +{tierCfg.trainingPerDay} Training/Tag · {formatMoney(tierCfg.wage)}/Tag
                    </span>
                  </div>
                  <button
                    className="btn btn-secondary btn-mini"
                    onClick={() => act({ type: 'fireApartmentStaff', memberId: member.id })}
                  >
                    Entlassen
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="hire-form">
          <label className="hire-field">
            <span className="muted small">Fähigkeit</span>
            <select
              className="welt-input"
              aria-label="Fähigkeit"
              value={hireStat}
              onChange={(e) => setHireStat(e.target.value as SkillId)}
            >
              {STAT_DEFS.map((def) => (
                <option key={def.id} value={def.id}>
                  {def.label}
                </option>
              ))}
            </select>
          </label>
          <label className="hire-field hire-field-wide">
            <span className="muted small">Personal</span>
            <select
              className="welt-input"
              aria-label="Personalstufe"
              value={hireTier}
              onChange={(e) => setHireTier(Number(e.target.value) as 1 | 2 | 3)}
            >
              {APARTMENT_STAFF_TIERS.map((t) => (
                <option key={t.tier} value={t.tier}>
                  {t.label} · +{t.trainingPerDay} Training/Tag
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn btn-primary btn-mini"
            disabled={hireBlocked}
            onClick={() => act({ type: 'hireApartmentStaff', stat: hireStat, tier: hireTier })}
          >
            Personal einstellen
          </button>
        </div>
        <p className="muted small">
          Einstellung: {formatMoney(hireTierCfg.hireCost)} · Lohn: {formatMoney(hireTierCfg.wage)} pro Tag · Training: +
          {hireTierCfg.trainingPerDay} {hireStatDef.label} pro Tag. Lohn wird beim Tagesabschluss abgezogen, Training
          läuft dann automatisch.
          {apt.staff.length >= slots ? ' Alle Plätze sind belegt.' : ''}
          {state.cash < hireTierCfg.hireCost ? ' Nicht genug Geld in der Kasse.' : ''}
        </p>
        <div className="actions">
          <button className="btn btn-secondary btn-mini" onClick={() => onNavigate('team', 'apartments')}>
            Appartements kaufen
          </button>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Personal · Appartements kaufen                                      */
/* ------------------------------------------------------------------ */

const APARTMENT_BLURBS = [
  'Kleine Wohnung mit Platz für zwei Mitarbeiter.',
  'Zweite Stufe mit einem zusätzlichen Platz für Personal.',
  'Dachwohnung mit Platz für vier Mitarbeiter.',
];

export function ApartmentsPage({ state, act }: { state: GameState; act: Act }) {
  const apt = state.apartment;
  const slots = apartmentSlots(apt.level);
  const wage = apartmentWagePerDay(apt);

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Appartements kaufen</h2>
            <div className="muted small">
              Dein Appartement: Stufe {apt.level} · {APARTMENT.levelLabels[apt.level - 1]} · {apt.staff.length}/{slots} Plätze
              {wage > 0 ? ` · Lohn ${formatMoney(wage)}/Tag` : ''}
            </div>
          </div>
        </div>
        <p className="muted">
          Größere Appartements bieten mehr Platz für Personal. Personal trainiert jeden Tag eine Fähigkeit und kostet Lohn
          beim Tagesabschluss. Der Kaufpreis wird sofort von der Kasse abgezogen.
        </p>
        <div className="apartment-grid">
          {[1, 2, 3].map((level) => {
            const isCurrent = apt.level === level;
            const isOwned = apt.level > level;
            const isNext = apt.level + 1 === level;
            const cost = level === 1 ? 0 : APARTMENT.upgradeCosts[level - 2];
            return (
              <article key={level} className={`apartment-card ${isCurrent ? 'apartment-card-current' : ''}`}>
                <div className="tile-label">Stufe {level}</div>
                <h3 className="apartment-title">{APARTMENT.levelLabels[level - 1]}</h3>
                <p className="muted small">{APARTMENT_BLURBS[level - 1]}</p>
                <div className="apartment-facts">
                  <div className="row">
                    <span>Plätze für Personal</span>
                    <strong>{apartmentSlots(level)}</strong>
                  </div>
                  <div className="row">
                    <span>Kaufpreis</span>
                    <strong>{level === 1 ? 'Start' : formatMoney(cost)}</strong>
                  </div>
                </div>
                <div className="actions">
                  {isCurrent && <span className="good small">Dein Appartement</span>}
                  {isOwned && <span className="muted small">Im Besitz</span>}
                  {isNext && (
                    <button
                      className="btn btn-primary btn-mini"
                      disabled={state.cash < cost}
                      onClick={() => act({ type: 'upgradeApartment' })}
                    >
                      Kaufen ({formatMoney(cost)})
                    </button>
                  )}
                  {!isCurrent && !isOwned && !isNext && (
                    <span className="muted small">Erst Stufe {level - 1} kaufen</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {state.cash < (apartmentUpgradeCost(apt.level) ?? 0) && apartmentUpgradeCost(apt.level) !== null && (
          <p className="warn-line">
            Nicht genug Geld in der Kasse. Nächstes Appartement kostet {formatMoney(apartmentUpgradeCost(apt.level) ?? 0)}.
          </p>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Freelancer · Firmenarbeit                                           */
/* ------------------------------------------------------------------ */

export function CompanyWorkPage({
  state,
  act,
  onNavigate,
}: {
  state: GameState;
  act: Act;
  onNavigate: (main: MainTab, sub: SubTab) => void;
}) {
  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Firmenarbeit</h2>
            <div className="muted small">Neben Aufträgen kannst du selbst im eigenen Unternehmen arbeiten.</div>
          </div>
        </div>
        <p className="muted">
          Jede Schicht kostet 1 Fokus. Du bekommst +{COMPANY_WORK.xp} XP und trainierst Verkauf sowie Logistik. Nach 6
          Trainingspunkten steigt die Fähigkeit um 1. Für mehr Training stellst du im Appartement Personal ein.
        </p>
        <CompanyWorkCard state={state} act={act} />
        <div className="actions">
          <button className="btn btn-secondary btn-mini" onClick={() => onNavigate('team', 'staff')}>
            Zu Personal &amp; Stats
          </button>
          <button className="btn btn-secondary btn-mini" onClick={() => onNavigate('freelance', 'jobs')}>
            Zu den Aufträgen
          </button>
        </div>
      </section>
      <section className="panel">
        <h2>Deine Fähigkeiten</h2>
        <StatList state={state} />
      </section>
    </div>
  );
}
