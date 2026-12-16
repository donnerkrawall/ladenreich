import { MAX_SKILL_LEVEL } from '../game/data';
import {
  formatMoney,
  upgradeSkill,
  xpProgress,
} from '../game/engine';
import type { GameState, SkillInfo, SkillId } from '../game/types';

type Act = (mutator: (state: GameState) => GameState) => void;

interface Props {
  state: GameState;
  act: Act;
  skills: SkillInfo[];
}

function effectValue(id: SkillId, level: number): string {
  switch (id) {
    case 'sales':
      return `Aktuell: +${level * 6} % Nachfrage`;
    case 'craft':
      return `Aktuell: −${level * 8} % Einkaufskosten`;
    case 'logistics': {
      const slots = level >= 2 ? ' · 1 Extra-Regalplatz aktiv' : '';
      return `Aktuell: +${level * 10} % Kapazität${slots}`;
    }
    case 'finance':
      return `Aktuell: −${level * 6} % Fixkosten`;
  }
}

export function SkillsPanel({ state, act, skills }: Props) {
  const progress = xpProgress(state.xp);
  const spent = Object.values(state.skills).reduce((sum, v) => sum + v, 0);

  return (
    <div className="stack">
      <section className="card character-card">
        <div className="character-head">
          <div>
            <div className="modal-kicker">Charakter</div>
            <h2 className="character-level">Level {progress.level}</h2>
            <p className="muted">
              {progress.current} / {progress.needed} XP bis zum nächsten Level. Jedes Level bringt 1 Skillpunkt.
            </p>
          </div>
          <div className="points-box">
            <span className="small muted">Skillpunkte</span>
            <strong>{state.skillPoints}</strong>
            <span className="small muted">vergeben: {spent} / {skills.length * MAX_SKILL_LEVEL}</span>
          </div>
        </div>
        <div className="meter meter-large">
          <div className="meter-fill" style={{ width: `${progress.percent}%` }} />
        </div>
        <p className="muted small">
          XP bekommst du für Aufträge, für jeden Betrieb, der verkauft, und für deine eigenen Schichten.
          Skills sind ein Vorteil, kein Muss: Jeder Betrieb läuft auch ohne Skillpunkte.
        </p>
      </section>

      <div className="skills-grid">
        {skills.map((skill) => {
          const level = state.skills[skill.id];
          const maxed = level >= MAX_SKILL_LEVEL;
          const canBuy = !maxed && state.skillPoints > 0;
          return (
            <article key={skill.id} className="card skill-card">
              <div className="skill-head">
                <span className="skill-emoji" aria-hidden="true">{skill.emoji}</span>
                <div>
                  <h3>{skill.name}</h3>
                  <p className="muted small">{skill.description}</p>
                </div>
              </div>
              <div className="skill-dots" aria-label={`Stufe ${level} von ${MAX_SKILL_LEVEL}`}>
                {Array.from({ length: MAX_SKILL_LEVEL }).map((_, i) => (
                  <span key={i} className={`skill-dot ${i < level ? 'on' : ''}`} />
                ))}
              </div>
              <p className="small">
                <strong>{effectValue(skill.id, level)}</strong>
                <span className="muted block">Pro Stufe: {skill.effectPerLevel}</span>
              </p>
              <button
                className="btn btn-primary btn-block"
                disabled={!canBuy}
                onClick={() => act((s) => upgradeSkill(s, skill.id))}
              >
                {maxed ? 'Maximal' : state.skillPoints > 0 ? 'Stufe erhöhen (1 Punkt)' : 'Kein Skillpunkt übrig'}
              </button>
            </article>
          );
        })}
      </div>

      <section className="card">
        <h2>Was dir noch offen steht</h2>
        <ul className="plain-list">
          <li>Level 3: Kramstand zum Laden ausbauen ({formatMoney(1150)})</li>
          <li>Level 5: zweiter Betrieb erlaubt</li>
          <li>Level 8: dritter Betrieb erlaubt</li>
          <li>Logistik Stufe 2: ein zusätzlicher Regalplatz</li>
          <li>Nebenverdienst: Aufträge mit dem passenden Skill zahlen 10 % mehr pro Stufe</li>
        </ul>
      </section>
    </div>
  );
}
