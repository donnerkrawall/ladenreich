import { useState } from 'react';
import {
  FOCUS_COST,
  FOCUS_MAX,
  FOCUS_REGEN_MS,
  SECOND_SHOP_LEVEL,
  SHOP_TYPES,
  TOOL_POINTS_PER_LEVEL,
} from '../game/data';

export interface TutorialStep {
  id: string;
  title: string;
  points: string[];
}

/** Zahl mit deutschem Format und Euro-Zeichen, z. B. 320 €. */
function euro(value: number): string {
  return `${value.toLocaleString('de-DE', { maximumFractionDigits: 2 })} €`;
}

/** Zählt Einheiten mit passender Mehrzahl, z. B. „1 Punkt“ / „4 Punkte“. */
function count(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

const regenMinutes = Math.round(FOCUS_REGEN_MS / 60000);
const focusPoints = count(FOCUS_MAX, 'Punkt', 'Punkte');
const toolPoints = count(TOOL_POINTS_PER_LEVEL, 'Werkzeugpunkt', 'Werkzeugpunkte');

/** Basic-Tutorial: Freelancer, Punkte, Geschäfte und Warenbörse. */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'freelancer',
    title: 'Freelancer',
    points: [
      'Unter Freelancer → Aufträge erledigst du jeden Tag Aufträge für Geld und XP.',
      `Jeder Auftrag kostet ${FOCUS_COST} Fokus. Sicher klappt immer, riskant zahlt mehr oder weniger.`,
      `Unter Firmenarbeit trainierst du mit ${FOCUS_COST} Fokus Verkauf und Logistik.`,
    ],
  },
  {
    id: 'punkte',
    title: 'Punkte',
    points: [
      `Fokus: höchstens ${focusPoints}. Alle ${regenMinutes} Minuten kommt ein Punkt dazu. Ein Auftrag oder deine Schicht kostet ${FOCUS_COST} Fokus.`,
      `XP bringen dich ins nächste Level. Pro Levelaufstieg bekommst du ${toolPoints}.`,
      'Werkzeugpunkte gibst du unter Personal → Werkzeuge für Werkzeuge aus.',
    ],
  },
  {
    id: 'geschaefte',
    title: 'Geschäfte',
    points: [
      `Ein Kramstand kostet ${euro(SHOP_TYPES.cart.setupCost)}. Lege Produkte ins Regal und setze Preise.`,
      'Preisniveau, Umbau und deine Schicht stellst du mit der Live-Vorschau ein.',
      `Ab Level ${SHOP_TYPES.shop.requiredLevel} baust du zum Laden aus, ab Level ${SECOND_SHOP_LEVEL} eröffnest du einen zweiten Betrieb.`,
    ],
  },
  {
    id: 'warenboerse',
    title: 'Warenbörse',
    points: [
      'Die Warenbörse findest du unter Markt → Weltmarkt. Dort kaufst du Ware von Bots und Spielern oder bietest eigene Ware an.',
      'Gekaufte Ware liegt in deinem Handelslager. Von dort lieferst du auch Aufträge der Auftragsbörse.',
      'In der Auftragsbörse nimmst du feste Gesuche an oder stellst selbst einen Auftrag ein.',
    ],
  },
];

interface PromptProps {
  onStart: () => void;
  onLater: () => void;
}

/** Kleines Pop-up beim Start: Frage, ob das Tutorial gemacht wird. */
export function TutorialPrompt({ onStart, onLater }: PromptProps) {
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="tutorial-prompt-title">
        <h2 id="tutorial-prompt-title">Tutorial</h2>
        <p>
          In {TUTORIAL_STEPS.length} kurzen Schritten lernst du Freelancer, Punkte, Geschäfte und die Warenbörse
          kennen.
        </p>
        <div className="actions modal-actions">
          <button type="button" className="btn btn-primary" onClick={onStart}>
            Tutorial machen
          </button>
          <button type="button" className="btn btn-ghost" onClick={onLater}>
            Später
          </button>
        </div>
        <p className="muted small tutorial-hint">Du findest das Tutorial jederzeit in der Enzyklopädie.</p>
      </div>
    </div>
  );
}

interface ModalProps {
  onClose: () => void;
  onFinish: () => void;
}

export function TutorialModal({ onClose, onFinish }: ModalProps) {
  const [index, setIndex] = useState(0);
  const step = TUTORIAL_STEPS[index];
  const last = index === TUTORIAL_STEPS.length - 1;

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal tutorial-modal" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
        <div className="panel-head">
          <h2 id="tutorial-title">Tutorial</h2>
          <button type="button" className="link-btn" onClick={onClose}>
            Schließen
          </button>
        </div>

        <div className="tutorial-progress" aria-hidden="true">
          {TUTORIAL_STEPS.map((item, i) => (
            <span key={item.id} className={`tutorial-dot ${i <= index ? 'tutorial-dot-on' : ''}`} />
          ))}
        </div>
        <div className="tutorial-count">
          Schritt {index + 1} von {TUTORIAL_STEPS.length}
        </div>

        <h3 className="tutorial-step-title">{step.title}</h3>
        <ul className="tutorial-points">
          {step.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>

        <div className="tutorial-nav">
          <button
            type="button"
            className="btn btn-secondary btn-mini"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            Zurück
          </button>
          {last ? (
            <button type="button" className="btn btn-primary" onClick={onFinish}>
              Fertig
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setIndex((i) => i + 1)}>
              Weiter
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
