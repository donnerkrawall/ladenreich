import { CARDS_PER_SKILL, FOCUS_MAX, TOOLS } from '../game/data';
import {
  cityPulseForDay,
  doJob,
  focusRegenRemainingMs,
  formatMoney,
  jobBoardForDay,
} from '../game/engine';
import type { GameState, JobType } from '../game/types';
import type { Tab } from '../App';

type Act = (mutator: (state: GameState) => GameState) => void;

interface Props {
  state: GameState;
  act: Act;
  onGo: (tab: Tab) => void;
  now: number;
}

function branchLabel(job: JobType): string {
  return TOOLS.find((t) => t.id === job.id)?.branch ?? '';
}

export function JobsPanel({ state, act, onGo, now }: Props) {
  const board = jobBoardForDay(state.day);
  const regenMin = Math.ceil(focusRegenRemainingMs(state, now) / 60000);
  const last = state.lastJobResult;
  const noFocus = state.focus < 1;
  const pulse = cityPulseForDay(state.day);

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <h2>Fokus-Auftragsbrett</h2>
          <span className="muted small">
            Fokus {state.focus}/{FOCUS_MAX}
            {state.focus < FOCUS_MAX && regenMin > 0 ? `, nächster Punkt in ${regenMin} Min` : ''}
          </span>
        </div>
        <p className="muted">
          Drei Aufträge stehen heute zur Wahl. Jeder kostet 1 Fokus. Wähle sicher oder riskant.
        </p>
        {pulse.activeToday && (
          <div className="warn-line">
            Stadtpuls heute: {pulse.event.name}. Jeder Auftrag bringt +{formatMoney(pulse.event.jobBonusPay)} und +{pulse.event.jobBonusXp} XP extra.
          </div>
        )}

        {last && (
          <div className={`job-result ${last.mode === 'risky' && !last.success ? 'job-result-fail' : ''}`} role="status">
            <strong>{last.title}:</strong>{' '}
            {last.mode === 'safe'
              ? `sicher erledigt. +${formatMoney(last.pay)}, +${last.xp} XP`
              : last.success
                ? `riskant geglückt. +${formatMoney(last.pay)}, +${last.xp} XP`
                : `riskant daneben. +${formatMoney(last.pay)}, +${last.xp} XP`}
          </div>
        )}

        <div className="job-grid">
          {board.map((job) => (
            <article key={job.id} className="job-card">
              <div className="job-branch">{branchLabel(job)}</div>
              <h3>{job.title}</h3>
              <p className="muted small">{job.description}</p>
              <p className="muted small">
                Kontaktstand: {state.jobStreak[job.id] ?? 0} von {CARDS_PER_SKILL}
                {state.cards.filter((c) => !c.used && c.skill === job.id).length > 0
                  ? `, ${state.cards.filter((c) => !c.used && c.skill === job.id).length} Kontaktkarte einsatzbereit`
                  : `, noch ${CARDS_PER_SKILL - (state.jobStreak[job.id] ?? 0)} erfolgreicher Auftrag bis zur Kontaktkarte`}
              </p>
              <div className="job-options">
                <button
                  className="btn btn-secondary job-btn"
                  disabled={noFocus}
                  onClick={() => act((s) => doJob(s, job.id, 'safe', Date.now()))}
                >
                  <span className="job-btn-title">Sicher</span>
                  <span className="job-btn-sub">+{formatMoney(job.safePay)}, +{job.safeXp} XP</span>
                </button>
                <button
                  className="btn btn-secondary job-btn"
                  disabled={noFocus}
                  onClick={() => act((s) => doJob(s, job.id, 'risky', Date.now()))}
                >
                  <span className="job-btn-title">Riskant</span>
                  <span className="job-btn-sub">
                    {Math.round(job.chance * 100)} %: +{formatMoney(job.riskyPay)}, +{job.riskyXp} XP
                  </span>
                  <span className="job-btn-sub muted">
                    {Math.round((1 - job.chance) * 100)} %: +{formatMoney(job.riskyFailPay)}, +{job.riskyFailXp} XP
                  </span>
                </button>
              </div>
            </article>
          ))}
        </div>

        {noFocus && (
          <div className="actions">
            <span className="muted small">Kein Fokus übrig. Warte auf den nächsten Punkt oder schließe den Tag ab.</span>
            <button className="btn btn-secondary btn-mini" onClick={() => onGo('overview')}>Zur Übersicht</button>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>So funktioniert Fokus</h2>
        <ul className="plain-list">
          <li>Du hast höchstens {FOCUS_MAX} Fokus. Alle 30 Minuten kommt 1 Punkt dazu, auch wenn du nicht da bist.</li>
          <li>Ein Auftrag kostet 1 Fokus. Deine eigene Schicht in einem Betrieb kostet ebenfalls 1 Fokus am Tagesende.</li>
          <li>Fokus kann man nicht kaufen. So bleibt Freelancing ein Nebenverdienst und wird nicht zur Hauptquelle.</li>
          <li>Riskant lohnt sich im Schnitt mehr, kann aber fehlschlagen. Beide Beträge stehen vorher auf der Karte.</li>
        </ul>
      </section>
    </div>
  );
}
