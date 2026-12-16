import { SHOP_TYPES } from '../game/data';
import { formatMoney, levelFromXp, maxShops, previewShopToday, xpProgress } from '../game/engine';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  hint: string;
  onGo: (tab: 'overview' | 'shops' | 'jobs' | 'character') => void;
  onEndDay: () => void;
}

export function Dashboard({ state, hint, onGo, onEndDay }: Props) {
  const previews = state.shops.map((shop) => ({
    shop,
    res: previewShopToday(state, shop),
  }));
  const forecastProfit = previews.reduce((sum, p) => sum + p.res.profit, 0);
  const lastReport = state.history[0];
  const level = levelFromXp(state.xp);
  const limit = maxShops(state);
  const progress = xpProgress(state.xp);

  return (
    <div className="stack">
      <section className="hint-card">
        <div className="hint-eyebrow">Nächster Schritt</div>
        <h2 className="hint-text">{hint}</h2>
        <div className="hint-actions">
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
                  {state.skillPoints} Skillpunkt{state.skillPoints > 1 ? 'e' : ''} vergeben
                </button>
              )}
            </>
          )}
        </div>
      </section>

      {state.shops.length === 0 ? (
        <section className="card intro-card">
          <h2>Deine erste Woche</h2>
          <ol className="steps">
            <li>
              <strong>Startkapital verdienen.</strong> Erledige Aufträge. Sie kosten Energie, bringen Geld und Erfahrung.
              Ein Kramstand kostet {formatMoney(SHOP_TYPES.cart.setupCost)}.
            </li>
            <li>
              <strong>Kramstand eröffnen.</strong> Wähle einen Standort. Günstige Lagen wie der Wochenmarkt sind für den Anfang ideal.
            </li>
            <li>
              <strong>Selbst arbeiten oder Personal einstellen.</strong> Deine Schicht bringt Service und Kapazität.
              Eine Aushilfe übernimmt, während du Aufträge machst oder andere Betriebe aufbaust.
            </li>
            <li>
              <strong>Aufsteigen.</strong> Mit Level 3 kannst du einen Kramstand zum Laden ausbauen. Ab Level 5 öffnet sich ein zweiter Betrieb.
            </li>
          </ol>
          <p className="muted">
            Deine Startkasse beträgt {formatMoney(300)}. Jeder Tag endet mit einer Abrechnung. Du kannst so viele Tage spielen, wie du willst.
          </p>
        </section>
      ) : (
        <section className="card">
          <div className="section-head">
            <h2>Betriebe heute</h2>
            <span className="pill">Prognose gesamt: <strong>{formatMoney(forecastProfit)}</strong></span>
          </div>
          <div className="shop-grid">
            {previews.map(({ shop, res }) => (
              <article key={shop.id} className="mini-shop">
                <div className="mini-shop-head">
                  <span className="mini-shop-emoji" aria-hidden="true">{SHOP_TYPES[shop.type].emoji}</span>
                  <div>
                    <h3>{shop.name}</h3>
                    <p className="muted small">{res.locationName} · {SHOP_TYPES[shop.type].label}</p>
                  </div>
                  <span className={`profit-badge ${res.profit >= 0 ? 'good' : 'bad'}`}>
                    {formatMoney(res.profit)}
                  </span>
                </div>
                <div className="mini-shop-stats">
                  <span>Umsatz {formatMoney(res.revenue)}</span>
                  <span>Verkäufe {Math.round(res.units)}/{res.capacity}</span>
                  <span className={res.unstaffed ? 'warn-text' : ''}>
                    {res.ownerWorked ? 'Du arbeitest' : res.unstaffed ? 'Unbesetzt' : 'Personal läuft'}
                  </span>
                </div>
              </article>
            ))}
          </div>
          <div className="forecast-note muted small">
            Prognose für heute bei aktuellem Sortiment, Preis und Personal.
            {progress.level < 3 && ' Ab Level 3 kannst du Kramstände zu Läden ausbauen.'}
          </div>
        </section>
      )}

      <div className="two-col">
        <section className="card">
          <h2>Letzte Abrechnung</h2>
          {lastReport ? (
            <>
              <div className="report-row">
                <span>Tag {lastReport.day}</span>
                <strong className={lastReport.totalProfit >= 0 ? 'good-text' : 'bad-text'}>
                  {formatMoney(lastReport.totalProfit)}
                </strong>
              </div>
              <div className="report-row">
                <span>Aufträge</span>
                <span>{formatMoney(lastReport.jobIncome)}</span>
              </div>
              <div className="report-row">
                <span>Kasse danach</span>
                <span>{formatMoney(lastReport.cashAfter)}</span>
              </div>
              <div className="report-row">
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

        <section className="card">
          <h2>Dein Fortschritt</h2>
          <div className="report-row">
            <span>Level</span>
            <strong>{level}</strong>
          </div>
          <div className="report-row">
            <span>Nächste Stufe</span>
            <span>{progress.current} / {progress.needed} XP</span>
          </div>
          <div className="report-row">
            <span>Betriebe</span>
            <span>{state.shops.length} / {limit}</span>
          </div>
          <div className="report-row">
            <span>Erledigte Aufträge</span>
            <span>{state.jobsDone}</span>
          </div>
          <div className="report-row">
            <span>Gewinn gesamt</span>
            <span>{formatMoney(state.totalProfit)}</span>
          </div>
          <button className="btn btn-secondary btn-block" onClick={onEndDay}>
            Tag {state.day} abschließen
          </button>
        </section>
      </div>
    </div>
  );
}
