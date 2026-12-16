import { SKILLS } from '../game/data';
import { doJob, formatMoney, jobViews } from '../game/engine';
import type { GameState } from '../game/types';

type Act = (mutator: (state: GameState) => GameState) => void;

interface Props {
  state: GameState;
  act: Act;
  onGo: (tab: 'overview' | 'shops' | 'jobs' | 'character') => void;
}

export function JobsPanel({ state, act, onGo }: Props) {
  const views = jobViews(state);
  const skillName = (id: string) => SKILLS.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="stack">
      <section className="card">
        <div className="section-head">
          <h2>Aufträge für heute</h2>
          <span className="pill">Energie: {state.energy} übrig</span>
        </div>
        <p className="muted">
          Jeder Auftrag kostet Energie und bringt Geld und Erfahrung. Die Energie füllt sich zu Beginn jedes Tages auf.
          Ein Auftrag, der zu deinen Skills passt, zahlt mehr.
        </p>
        <div className="jobs-grid">
          {views.map(({ job, pay, locked, reason, affordable }) => (
            <article key={job.id} className={`job-card ${locked ? 'job-locked' : ''}`}>
              <div className="job-head">
                <span className="job-emoji" aria-hidden="true">{job.emoji}</span>
                <div>
                  <h3>{job.title}</h3>
                  <div className="job-tags">
                    <span className="pill pill-small">{job.energy} Energie</span>
                    <span className="pill pill-small pill-xp">+{job.xp} XP</span>
                  </div>
                </div>
              </div>
              <p className="muted small">{job.description}</p>
              {job.paySkill && (
                <p className="small">
                  Zahlt {formatMoney(pay)} · steigt mit {skillName(job.paySkill)} (+10 % pro Stufe)
                </p>
              )}
              {!job.paySkill && <p className="small">Zahlt {formatMoney(pay)}</p>}
              <button
                className="btn btn-primary btn-block"
                disabled={locked || !affordable}
                title={locked ? reason : !affordable ? 'Nicht genug Energie' : undefined}
                onClick={() => act((s) => doJob(s, job.id))}
              >
                {locked ? reason : !affordable ? 'Nicht genug Energie' : `Erledigen (+${formatMoney(pay)})`}
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Aufträge oder Betrieb?</h2>
        <p>
          Aufträge sind dein Startkapital und eine gute Überbrückung. Sie bringen aber nur Geld, wenn du aktiv klickst.
          Ein Betrieb verdient jeden Tag, auch ohne dich. Ein gut geführter Kramstand bringt mehr pro Tag als die
          beste Auftragsserie.
        </p>
        <button className="btn btn-secondary" onClick={() => onGo('shops')}>
          {state.shops.length === 0 ? 'Kramstand eröffnen' : 'Zu den Betrieben'}
        </button>
      </section>
    </div>
  );
}
