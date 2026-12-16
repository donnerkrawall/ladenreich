import { ONBOARDING_STEPS, SHOP_TYPES } from '../game/data';
import {
  cityPulseForDay,
  deliverWeeklyProject,
  formatMoney,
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
import type { GameState } from '../game/types';
import type { Tab } from '../App';

interface Props {
  state: GameState;
  hint: string;
  onGo: (tab: Tab) => void;
  act: (mutator: (state: GameState) => GameState) => void;
  onboarding: { title: string; tab: Tab } | null;
  onSkipOnboarding: () => void;
}

export function Dashboard({ state, hint, onGo, act, onboarding, onSkipOnboarding }: Props) {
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
              <button className="btn btn-primary" onClick={() => onGo('shops')}>Betriebe verwalten</button>
              {state.skillPoints > 0 && (
                <button className="btn btn-secondary" onClick={() => onGo('character')}>
                  Werkzeug freischalten
                </button>
              )}
            </>
          )}
        </div>
      </section>

      {state.shops.length === 0 ? (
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
              <strong>Regler ausprobieren.</strong> Die Live-Vorschau zeigt vor dem Übernehmen, was Preis, Aufmachung und deine Schicht ändern.
            </li>
            <li>
              <strong>Aufsteigen.</strong> Mit Level 3 kannst du einen Kramstand zum Laden ausbauen. Ab Level 5 öffnet sich ein zweiter Betrieb.
            </li>
          </ol>
          <p className="muted small">
            Du startest mit {formatMoney(300)} und 4 Fokus. Jeder Tag endet mit einem Bericht. Du kannst so viele Tage spielen, wie du willst.
          </p>
        </section>
      ) : (
        <section className="panel">
          <div className="panel-head">
            <h2>Betriebe heute</h2>
            <span className="muted small">Prognose gesamt: <strong className={forecastProfit >= 0 ? 'good' : 'bad'}>{formatMoney(forecastProfit)}</strong></span>
          </div>
          <div>
            {previews.map(({ shop, res }) => (
              <div key={shop.id} className="row shop-row">
                <div>
                  <div className="row-title">{shop.name}</div>
                  <div className="muted small">
                    {res.locationName}, {SHOP_TYPES[shop.type].label}
                  </div>
                </div>
                <div className="row-right">
                  <div className={`row-value ${res.profit >= 0 ? 'good' : 'bad'}`}>{formatMoney(res.profit)}</div>
                  <div className="muted small">
                    {Math.round(res.units)} von {res.capacity} Verkäufen, Zufriedenheit {res.satisfaction} %
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="actions">
            <button className="btn btn-secondary" onClick={() => onGo('shops')}>Betriebe verwalten</button>
          </div>
        </section>
      )}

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
                  onClick={() => act((s) => deliverWeeklyProject(s, 'self'))}
                >
                  Selbst liefern: +{formatMoney(selfNet)} (Einkauf {formatMoney(selfCost)}), +{weekly.project.rewardXp} XP
                </button>
                <button
                  className="btn btn-secondary btn-mini"
                  onClick={() => act((s) => deliverWeeklyProject(s, 'partner'))}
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
