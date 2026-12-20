import { useState } from 'react';
import { SHOP_TYPES } from '../game/data';
import {
  formatMoney,
  goalOptions,
  levelFromXp,
  round2,
  upgradeCostFor,
} from '../game/engine';
import type { BrakeAction, DailyGoal, DayReport, GameState } from '../game/types';
import type { Tab } from '../App';

/* ------------------------------------------------------------------ */
/* Feierabend-Bericht (A4/A5)                                          */
/* ------------------------------------------------------------------ */

interface BrakeView {
  shopId: string;
  text: string;
  loss: number;
  action?: { type: BrakeAction['type']; label: string };
}

function computeBrake(report: DayReport, state: GameState): BrakeView | null {
  const results = report.shopResults;
  const level = levelFromXp(state.xp);

  // D1: Eine Filiale, deren Lagerbudget gebremst hat, braucht keine Personalsuche, sondern ein höheres Budget.
  const budget = results
    .filter((r) => r.budgetLimited && r.lostUnits > 0.5)
    .sort((a, b) => b.lostUnits - a.lostUnits)[0];
  if (budget) {
    const avgMargin = budget.units > 0 ? (budget.revenue - budget.cogs) / budget.units : 1;
    const loss = round2(budget.lostUnits * Math.max(0.5, avgMargin));
    return {
      shopId: budget.shopId,
      text: `${budget.name}: Das Lagerbudget ist zu knapp. ${Math.round(budget.lostUnits)} Verkäufe blieben liegen. Erhöhe es unter Geschäfte → Filialen.`,
      loss,
    };
  }

  const soldout = results
    .filter((r) => r.lostUnits > 0.5)
    .sort((a, b) => b.lostUnits - a.lostUnits)[0];
  if (soldout) {
    const shop = state.shops.find((s) => s.id === soldout.shopId);
    if (shop) {
      const cfg = SHOP_TYPES[shop.type];
      const avgMargin = soldout.units > 0 ? (soldout.revenue - soldout.cogs) / soldout.units : 1;
      const loss = round2(soldout.lostUnits * Math.max(0.5, avgMargin));
      const text = shop.manager
        ? `${soldout.name}: ${Math.round(soldout.lostUnits)} Verkäufe blieben liegen, weil die Kapazität nicht reichte. Prüfe das Profil der Filialleitung unter Geschäfte → Filialen.`
        : `${soldout.name}: ${Math.round(soldout.lostUnits)} Verkäufe blieben liegen, weil die Kapazität nicht reichte.`;
      if (shop.manager) return { shopId: shop.id, text, loss };
      if (shop.staff.length < cfg.maxStaff && state.cash >= 45) {
        return { shopId: shop.id, text, loss, action: { type: 'hire', label: 'Aushilfe einstellen (45 €)' } };
      }
      if (shop.type === 'cart' && level >= SHOP_TYPES.shop.requiredLevel && state.cash >= upgradeCostFor(state, shop)) {
        return {
          shopId: shop.id,
          text,
          loss,
          action: { type: 'upgrade', label: `Zum Laden ausbauen (${formatMoney(upgradeCostFor(state, shop))})` },
        };
      }
      return { shopId: shop.id, text, loss };
    }
  }

  const unstaffed = results.find((r) => r.unstaffed);
  if (unstaffed) {
    const shop = state.shops.find((s) => s.id === unstaffed.shopId);
    if (shop) {
      const cfg = SHOP_TYPES[shop.type];
      const avgMargin = unstaffed.units > 0 ? (unstaffed.revenue - unstaffed.cogs) / unstaffed.units : 1;
      const loss = round2(unstaffed.capacity * 0.25 * Math.max(0.5, avgMargin));
      const text = `${unstaffed.name}: Niemand war da. Der Betrieb lief nur mit 75 % Kapazität.`;
      if (shop.staff.length < cfg.maxStaff && state.cash >= 45) {
        return { shopId: shop.id, text, loss, action: { type: 'hire', label: 'Aushilfe einstellen (45 €)' } };
      }
      return { shopId: shop.id, text, loss, action: { type: 'owner', label: 'Ich arbeite dort' } };
    }
  }

  const low = results.find((r) => r.units > 0 && r.demand < r.capacity * 0.8);
  if (low) {
    const shop = state.shops.find((s) => s.id === low.shopId);
    if (shop?.manager) {
      return {
        shopId: low.shopId,
        text: `${low.name}: Zu wenig Nachfrage. Prüfe Preisniveau und Sortiment unter Geschäfte → Filialen.`,
        loss: 0,
      };
    }
    return {
      shopId: low.shopId,
      text: `${low.name}: Zu wenig Nachfrage. Preis oder Aufmachung bremsen.`,
      loss: 0,
      action: { type: 'tip', label: 'Preise auf Tipp setzen' },
    };
  }

  return null;
}

interface DayReportModalProps {
  report: DayReport;
  state: GameState;
  onClose: () => void;
  onChooseGoal: (goal: DailyGoal) => void;
  onBrakeAction: (action: BrakeAction) => void;
  onGo: (tab: Tab) => void;
}

export function DayReportModal({ report, state, onClose, onChooseGoal, onBrakeAction, onGo }: DayReportModalProps) {
  const [selectedGoal, setSelectedGoal] = useState<DailyGoal | null>(null);
  const goals = goalOptions(state);
  const brake = computeBrake(report, state);
  const hasFinance = state.tools.finance;

  const served = Math.round(report.shopResults.reduce((sum, r) => sum + r.units, 0));
  const bestLine = report.shopResults
    .flatMap((r) => r.lines)
    .sort((a, b) => b.units - a.units)[0];

  const finish = () => {
    if (selectedGoal) onChooseGoal(selectedGoal);
    else onClose();
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="report-title">
        <h2 id="report-title">Tag {report.day} ist geschlossen</h2>
        <p className="muted small">Kasse danach: {formatMoney(report.cashAfter)}</p>

        <div className="modal-section">
          <h3>Gelaufen</h3>
          <div className="row">
            <span>Gewinn aus Betrieben</span>
            <strong className={report.totalProfit >= 0 ? 'good' : 'bad'}>{formatMoney(report.totalProfit)}</strong>
          </div>
          <div className="row">
            <span>Umsatz</span>
            <span>{formatMoney(report.totalRevenue)}</span>
          </div>
          <div className="row">
            <span>Aufträge</span>
            <span>{formatMoney(report.jobIncome)}</span>
          </div>
          <div className="row">
            <span>Bediente Kunden</span>
            <span>{served}</span>
          </div>
          {bestLine && bestLine.units > 0 && (
            <div className="row">
              <span>Meistverkauft</span>
              <span>{bestLine.name} ({Math.round(bestLine.units)} Stück)</span>
            </div>
          )}
          <div className="row">
            <span>Erfahrung</span>
            <span>+{report.xpGained} XP</span>
          </div>
          {report.goalLabel && (
            <div className="row">
              <span>Tagesziel: {report.goalLabel}</span>
              <span className={report.goalMet ? 'good' : 'muted'}>
                {report.goalMet ? `Erreicht, +${report.goalXp} XP` : 'Verpasst'}
              </span>
            </div>
          )}
        </div>

        <div className="modal-section">
          <h3>Bremse</h3>
          {report.shopResults.length === 0 ? (
            <>
              <p className="muted">Noch kein Betrieb. Eröffne deinen ersten Kramstand.</p>
              <div className="actions">
                <button className="btn btn-secondary btn-mini" onClick={() => onGo('shops')}>Betrieb eröffnen</button>
              </div>
            </>
          ) : brake ? (
            <>
              <p>{brake.text}</p>
              {hasFinance && brake.loss > 0 && (
                <p className="muted small">Geschätzter Verlust: {formatMoney(brake.loss)} pro Tag.</p>
              )}
              {hasFinance && brake.action ? (
                <div className="actions">
                  <button
                    className="btn btn-primary btn-mini"
                    onClick={() => onBrakeAction({ type: brake.action!.type, shopId: brake.shopId })}
                  >
                    {brake.action.label}
                  </button>
                </div>
              ) : (
                <div className="actions">
                  <button className="btn btn-secondary btn-mini" onClick={() => onGo('shops')}>Zum Betrieb</button>
                </div>
              )}
              {!hasFinance && (
                <p className="muted small">
                  Mit dem Werkzeug Kassenblick siehst du hier den Verlust in Euro und einen passenden Knopf.
                </p>
              )}
            </>
          ) : (
            <p>Nichts bremst. Der Betrieb läuft rund.</p>
          )}
        </div>

        <div className="modal-section">
          <h3>Morgen</h3>
          <p className="muted small">Wähle ein Tagesziel für Tag {state.day}. Es gilt bis zum nächsten Feierabend.</p>
          <div className="goal-list">
            {goals.map((goal) => (
              <button
                key={goal.id}
                className={`goal-btn ${selectedGoal?.id === goal.id ? 'goal-btn-active' : ''}`}
                onClick={() => setSelectedGoal(goal)}
              >
                <span>{goal.label}</span>
                <span className="muted small">+{goal.rewardXp} XP</span>
              </button>
            ))}
          </div>
          <div className="actions modal-actions">
            <button className="btn btn-primary" onClick={finish}>
              Weiter mit Tag {state.day}
            </button>
            {selectedGoal && (
              <button className="btn btn-ghost btn-mini" onClick={() => setSelectedGoal(null)}>
                Ziel abwählen
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Willkommen zurück                                                   */
/* ------------------------------------------------------------------ */

interface WelcomeBackProps {
  reports: DayReport[];
  onClose: () => void;
}

export function WelcomeBackModal({ reports, onClose }: WelcomeBackProps) {
  const totalProfit = round2(reports.reduce((sum, r) => sum + r.totalProfit, 0));
  const last = reports[reports.length - 1];

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <h2 id="welcome-title">Willkommen zurück</h2>
        <p className="muted small">
          {reports.length === 1 ? 'Ein Tag' : `${reports.length} Tage`} sind vergangen. Deine Betriebe haben ohne dich gearbeitet.
        </p>
        <div className="modal-section">
          <div className="row">
            <span>Gewinn in dieser Zeit</span>
            <strong className={totalProfit >= 0 ? 'good' : 'bad'}>{formatMoney(totalProfit)}</strong>
          </div>
          <div className="row">
            <span>Kasse jetzt</span>
            <span>{last ? formatMoney(last.cashAfter) : '–'}</span>
          </div>
          <div className="row">
            <span>Erfahrung</span>
            <span>+0 XP (offline gibt es kein XP)</span>
          </div>
          <div className="row">
            <span>Fokus</span>
            <span>wieder aufgefüllt</span>
          </div>
        </div>
        <div className="actions modal-actions">
          <button className="btn btn-primary" onClick={onClose}>Weiter</button>
        </div>
      </div>
    </div>
  );
}
