import { CARDS_PER_SKILL, FOCUS_MAX, TOOLS } from '../game/data';
import {
  cityPulseForDay,
  focusRegenRemainingMs,
  formatMoney,
  jobBoardForDay,
} from '../game/engine';
import { npcOverflowJobForDay } from '../game/npcs';
import type { GameState, JobType } from '../game/types';
import type { Act } from '../game/actions';
import type { Tab } from '../App';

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
  const hasFixedShop = state.shops.some((s) => s.type === 'shop');
  const overflowDone = state.lastNpcJob?.day === state.day;
  const overflow = overflowDone ? null : npcOverflowJobForDay(state);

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
                  onClick={() => act({ type: 'doJob', jobId: job.id, mode: 'safe' })}
                >
                  <span className="job-btn-title">Sicher</span>
                  <span className="job-btn-sub">+{formatMoney(job.safePay)}, +{job.safeXp} XP</span>
                </button>
                <button
                  className="btn btn-secondary job-btn"
                  disabled={noFocus}
                  onClick={() => act({ type: 'doJob', jobId: job.id, mode: 'risky' })}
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

      {hasFixedShop && (
        <section className="panel">
          <div className="panel-head">
            <h2>Überlauf-Aufträge der Stadt</h2>
            <span className="muted small">NPC-Läden geben ab, was sie selbst nicht schaffen</span>
          </div>
          <p className="muted small">
            Sobald du einen festen Laden hast, fragen NPC-Läden an geraden Tagen nach Hilfe. Höchstens ein Auftrag pro Tag,
            sicher, kostet 1 Fokus.
          </p>
          {overflowDone && state.lastNpcJob && (
            <div className="job-result" role="status">
              <strong>{state.lastNpcJob.title}:</strong> erledigt. +{formatMoney(state.lastNpcJob.pay)}, +{state.lastNpcJob.xp} XP
            </div>
          )}
          {overflow ? (
            <article className="job-card">
              <div className="job-branch">Überlauf-Auftrag</div>
              <h3>{overflow.npcName}: {overflow.units} × {overflow.productName}</h3>
              <p className="muted small">
                Der Laden hat mehr Nachfrage als eigene Kapazität und gibt den Überlauf ab.
              </p>
              <div className="actions">
                <button
                  className="btn btn-secondary btn-mini"
                  disabled={noFocus}
                  onClick={() => act({ type: 'doNpcJob' })}
                >
                  Annehmen (+{formatMoney(overflow.pay)}, +{overflow.xp} XP)
                </button>
              </div>
            </article>
          ) : (
            <p className="muted small">
              {overflowDone
                ? 'Der Überlauf-Auftrag für heute ist erledigt. Morgen geht es weiter.'
                : 'Heute kein Überlauf-Auftrag. An geraden Tagen fragen NPC-Läden nach Hilfe.'}
            </p>
          )}
        </section>
      )}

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
