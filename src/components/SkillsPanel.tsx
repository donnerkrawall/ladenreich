import { EXTRA_TOOLS, STAT_DEFS, STAT_MAX, STAT_STEP } from '../game/data';
import { xpProgress, xpThresholdForLevel } from '../game/engine';
import type { Act } from '../game/actions';
import type { GameState, ToolInfo } from '../game/types';

interface Props {
  state: GameState;
  act: Act;
  tools: ToolInfo[];
}

export function SkillsPanel({ state, act, tools }: Props) {
  const progress = xpProgress(state.xp);
  const nextLevelXp = xpThresholdForLevel(progress.level + 1);

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <h2>Fähigkeiten</h2>
          <span className="muted small">Training im Appartement und in der Zentrale</span>
        </div>
        <div className="stat-summary">
          {STAT_DEFS.map((def) => {
            const value = state.stats[def.id];
            const prog = state.training[def.id];
            return (
              <div key={def.id} className="stat-summary-row">
                <span className="stat-name">{def.label}</span>
                <strong className="stat-num">{value}</strong>
                <span className="muted small">
                  {value >= STAT_MAX ? 'Maximum' : `${prog} / ${STAT_STEP} bis Stufe ${value + 1}`} · {def.effect}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Werkzeugkasten</h2>
          <span className="muted small">
            Werkzeugpunkte: <strong className={state.skillPoints > 0 ? 'good' : ''}>{state.skillPoints}</strong>
          </span>
        </div>
        <p className="muted">
          Jeder Levelaufstieg gibt 1 Punkt. Jedes Werkzeug ändert eine Regel oder schaltet eine Anzeige frei.
          Es gibt keine Prozentboni auf den Umsatz.
        </p>
        <div className="meter" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Erfahrung">
          <div className="meter-fill" style={{ width: `${progress.percent}%` }} />
        </div>
        <div className="muted small meter-note">
          Level {progress.level}: {progress.current} / {progress.needed} XP. Nächster Punkt bei {nextLevelXp} XP.
        </div>

        <div className="tool-list">
          {tools.map((tool) => {
            const owned = state.tools[tool.id];
            return (
              <div key={tool.id} className="tool-row">
                <div>
                  <div className="tool-branch">{tool.branch}</div>
                  <div className="tool-name">{tool.name}</div>
                  <p className="muted small">{tool.description}</p>
                  <p className="small tool-effect">{tool.effect}</p>
                </div>
                <div className="tool-action">
                  {owned ? (
                    <span className="good small">Freigeschaltet</span>
                  ) : (
                    <button
                      className="btn btn-secondary btn-mini"
                      disabled={state.skillPoints < 1}
                      onClick={() => act({ type: 'unlockTool', toolId: tool.id })}
                    >
                      Freischalten
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Weitere Werkzeuge</h2>
          <span className="muted small">Jedes kostet 1 Werkzeugpunkt</span>
        </div>
        <div className="tool-list">
          {EXTRA_TOOLS.map((tool) => {
            const owned = state.extraTools[tool.id];
            return (
              <div key={tool.id} className="tool-row">
                <div>
                  <div className="tool-branch">{tool.branch}</div>
                  <div className="tool-name">{tool.name}</div>
                  <p className="muted small">{tool.description}</p>
                  <p className="small tool-effect">{tool.effect}</p>
                </div>
                <div className="tool-action">
                  {owned ? (
                    <span className="good small">Freigeschaltet</span>
                  ) : (
                    <button
                      className="btn btn-secondary btn-mini"
                      disabled={state.skillPoints < 1}
                      onClick={() => act({ type: 'unlockExtraTool', toolId: tool.id })}
                    >
                      Freischalten
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2>Woher XP kommt</h2>
        <ul className="plain-list">
          <li>Auftrag erledigt: 10 bis 18 XP, je nach Weg und Ergebnis.</li>
          <li>Verkaufstag mit Umsatz: 10 XP pro Betrieb.</li>
          <li>Eigene Schicht: 8 XP.</li>
          <li>Tagesziel erreicht: 15 XP.</li>
          <li>Aufmachung verbessert: 5 XP. Betrieb eröffnet: 10 XP. Umbau zum Laden: 20 XP.</li>
          <li>Offline gibt es kein XP. Reine Regler-Klicks ohne Übernahme geben kein XP.</li>
        </ul>
      </section>
    </div>
  );
}
