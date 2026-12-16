import { formatMoney } from '../game/engine';
import type { DayReport } from '../game/types';

interface ReportProps {
  report: DayReport;
  onClose: () => void;
}

export function DayReportModal({ report, onClose }: ReportProps) {
  const total =
    report.jobIncome + report.totalProfit;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Tagesabrechnung">
      <div className="modal">
        <div className="modal-kicker">Tagesabrechnung</div>
        <h2 className="modal-title">Tag {report.day} ist geschlossen</h2>

        {report.shopResults.length === 0 ? (
          <p className="muted">Du hattest heute keinen Betrieb offen.</p>
        ) : (
          <div className="table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Betrieb</th>
                  <th>Umsatz</th>
                  <th>Kosten</th>
                  <th>Gewinn</th>
                </tr>
              </thead>
              <tbody>
                {report.shopResults.map((r) => (
                  <tr key={r.shopId}>
                    <td>
                      <strong>{r.name}</strong>
                      <span className="muted small block">
                        {r.units} Verkäufe{r.lostUnits > 0 ? ` · ${Math.round(r.lostUnits)} verloren` : ''}
                      </span>
                    </td>
                    <td>{formatMoney(r.revenue)}</td>
                    <td>−{formatMoney(r.cogs + r.rent + r.wages + r.upkeep)}</td>
                    <td className={r.profit >= 0 ? 'good-text' : 'bad-text'}>{formatMoney(r.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="modal-summary">
          <div className="report-row">
            <span>Aufträge</span>
            <span>+{formatMoney(report.jobIncome)}</span>
          </div>
          <div className="report-row">
            <span>Betriebe</span>
            <span className={report.totalProfit >= 0 ? 'good-text' : 'bad-text'}>{formatMoney(report.totalProfit)}</span>
          </div>
          <div className="report-row">
            <span>Erfahrung</span>
            <span>+{report.xpGained} XP</span>
          </div>
          <div className="report-row report-total">
            <span>Kasse</span>
            <strong className={report.cashAfter < 0 ? 'bad-text' : ''}>{formatMoney(report.cashAfter)}</strong>
          </div>
        </div>
        <p className="muted small">
          Tagesergebnis inklusive Aufträgen: <strong>{formatMoney(total)}</strong>. Die Energie ist für Tag {report.day + 1} wieder aufgefüllt.
        </p>

        <div className="modal-actions">
          <button className="btn btn-primary" onClick={onClose}>Weiter mit Tag {report.day + 1}</button>
        </div>
      </div>
    </div>
  );
}

interface WelcomeProps {
  reports: DayReport[];
  onClose: () => void;
}

export function WelcomeBackModal({ reports, onClose }: WelcomeProps) {
  const shopProfit = reports.reduce((sum, r) => sum + r.totalProfit, 0);
  const lastCash = reports[reports.length - 1]?.cashAfter ?? 0;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Willkommen zurück">
      <div className="modal">
        <div className="modal-kicker">Willkommen zurück</div>
        <h2 className="modal-title">
          {reports.length} Tag{reports.length > 1 ? 'e' : ''}, in denen du weg warst
        </h2>
        <p className="muted">
          Deine Betriebe haben ohne dich gearbeitet. Ohne deine Schicht und ohne Personal läuft ein Betrieb mit
          75 % Kapazität. Mit Personal läuft er voll weiter.
        </p>
        <div className="table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>Tag</th>
                <th>Umsatz</th>
                <th>Gewinn</th>
                <th>Kasse</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.day}>
                  <td>Tag {r.day}</td>
                  <td>{formatMoney(r.totalRevenue)}</td>
                  <td className={r.totalProfit >= 0 ? 'good-text' : 'bad-text'}>{formatMoney(r.totalProfit)}</td>
                  <td>{formatMoney(r.cashAfter)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="modal-summary">
          <div className="report-row report-total">
            <span>Gewinn in deiner Abwesenheit</span>
            <strong className={shopProfit >= 0 ? 'good-text' : 'bad-text'}>{formatMoney(shopProfit)}</strong>
          </div>
          <div className="report-row">
            <span>Kasse jetzt</span>
            <span>{formatMoney(lastCash)}</span>
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={onClose}>Weiter</button>
        </div>
      </div>
    </div>
  );
}
