import { useEffect, useState } from 'react';
import './styles.css';
import { ENERGY_PER_DAY, SKILLS } from './game/data';
import {
  clearSave,
  loadGame,
  saveState,
} from './game/save';
import {
  createInitialState,
  endDay,
  formatMoney,
  levelFromXp,
  maxShops,
  nextStepHint,
  xpProgress,
} from './game/engine';
import type { DayReport, GameState } from './game/types';
import { Dashboard } from './components/Dashboard';
import { ShopsPanel } from './components/ShopsPanel';
import { JobsPanel } from './components/JobsPanel';
import { SkillsPanel } from './components/SkillsPanel';
import { DayReportModal, WelcomeBackModal } from './components/Modals';

type Tab = 'overview' | 'shops' | 'jobs' | 'character';

export default function App() {
  const [boot] = useState(() => loadGame(Date.now()));
  const [state, setState] = useState<GameState>(boot.state);
  const [tab, setTab] = useState<Tab>('overview');
  const [report, setReport] = useState<DayReport | null>(null);
  const [offline, setOffline] = useState<DayReport[] | null>(
    boot.offlineReports.length > 0 ? boot.offlineReports : null,
  );
  const [toast, setToast] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const act = (mutator: (current: GameState) => GameState) => {
    setState((current) => {
      try {
        return mutator(current);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Das hat nicht geklappt.';
        setToast(message);
        return current;
      }
    });
  };

  const handleEndDay = () => {
    const result = endDay(state, Date.now());
    setState(result.state);
    setReport(result.report);
  };

  const handleReset = () => {
    if (!window.confirm('Wirklich neu starten? Dein Spielstand wird gelöscht.')) return;
    clearSave();
    const fresh = createInitialState(Date.now());
    setState(fresh);
    setReport(null);
    setOffline(null);
    setTab('overview');
    setToast('Neues Spiel gestartet. Viel Erfolg!');
  };

  const progress = xpProgress(state.xp);
  const level = levelFromXp(state.xp);
  const hint = nextStepHint(state);
  const shopLimit = maxShops(state);

  const tabs: { id: Tab; label: string; badge?: string }[] = [
    { id: 'overview', label: 'Übersicht' },
    { id: 'shops', label: 'Betriebe', badge: state.shops.length > 0 ? String(state.shops.length) : undefined },
    { id: 'jobs', label: 'Aufträge' },
    { id: 'character', label: 'Charakter', badge: state.skillPoints > 0 ? String(state.skillPoints) : undefined },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">🛒</span>
            <div>
              <div className="brand-name">Ladenreich</div>
              <div className="brand-sub">Vom Kramstand zum Imperium</div>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              className="btn btn-ghost"
              onClick={() => setHelpOpen((v) => !v)}
              aria-expanded={helpOpen}
            >
              So funktioniert's
            </button>
            <button className="btn btn-primary" onClick={handleEndDay}>
              Tag {state.day} abschließen
              {state.energy > 0 && <span className="btn-note"> · {state.energy} Energie übrig</span>}
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        {helpOpen && (
          <section className="help-box">
            <h3>So funktioniert Ladenreich</h3>
            <ul>
              <li><strong>Aufträge</strong> kosten Energie und bringen Startkapital sowie Erfahrung.</li>
              <li>Ein <strong>Betrieb</strong> verkauft jeden Tag so viel, wie Nachfrage und Kapazität zulassen.</li>
              <li><strong>Preis:</strong> Jeder Standort hat ein Preisniveau. Der Tipp-Preis liegt etwas darüber und bringt am meisten Gewinn.</li>
              <li><strong>Aufmachung</strong> erhöht die Nachfrage. <strong>Personal</strong> erhöht Kapazität und Service. <strong>Du selbst</strong> bringst Service, kostet aber 1 Energie pro Tag.</li>
              <li><strong>Kapazität</strong> begrenzt die Verkäufe. Steht „verlorene Verkäufe“, lohnt sich mehr Personal oder ein größerer Betrieb.</li>
              <li>Jeder <strong>Skillpunkt</strong> kommt aus einem Levelaufstieg. Skills geben Vorteile, sind aber kein Pflichtprogramm.</li>
              <li>Deine Betriebe laufen weiter, wenn du nicht da bist. Maximal 7 Tage werden nachgeholt.</li>
            </ul>
          </section>
        )}

        <section className="stats-strip" aria-label="Spielstand">
          <div className="stat">
            <span className="stat-label">Tag</span>
            <span className="stat-value">{state.day}</span>
          </div>
          <div className="stat stat-cash">
            <span className="stat-label">Kasse</span>
            <span className={`stat-value ${state.cash < 0 ? 'neg' : ''}`}>{formatMoney(state.cash)}</span>
          </div>
          <div className="stat stat-progress">
            <div className="stat-progress-head">
              <span className="stat-label">Level {level}</span>
              <span className="stat-sub">{progress.current} / {progress.needed} XP</span>
            </div>
            <div className="meter" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
              <div className="meter-fill" style={{ width: `${progress.percent}%` }} />
            </div>
          </div>
          <div className="stat">
            <span className="stat-label">Energie</span>
            <div className="energy-dots" aria-label={`${state.energy} von ${ENERGY_PER_DAY} Energie`}>
              {Array.from({ length: ENERGY_PER_DAY }).map((_, i) => (
                <span key={i} className={`dot ${i < state.energy ? 'dot-on' : ''}`} />
              ))}
            </div>
          </div>
          <div className="stat">
            <span className="stat-label">Skillpunkte</span>
            <span className={`stat-value ${state.skillPoints > 0 ? 'accent' : ''}`}>{state.skillPoints}</span>
          </div>
        </section>

        <nav className="tabs" aria-label="Bereiche">
          {tabs.map((t) => (
            <button
              key={t.id}
              className={`tab ${tab === t.id ? 'tab-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.badge && <span className="tab-badge">{t.badge}</span>}
            </button>
          ))}
        </nav>

        {tab === 'overview' && (
          <Dashboard state={state} hint={hint} onGo={setTab} onEndDay={handleEndDay} />
        )}
        {tab === 'shops' && (
          <ShopsPanel state={state} act={act} onGo={setTab} shopLimit={shopLimit} />
        )}
        {tab === 'jobs' && <JobsPanel state={state} act={act} onGo={setTab} />}
        {tab === 'character' && <SkillsPanel state={state} act={act} skills={SKILLS} />}

        <footer className="footer">
          <span>Ladenreich · Prototyp v0.1 · Spielstand wird lokal im Browser gespeichert.</span>
          <button className="link-btn" onClick={handleReset}>Neu starten</button>
        </footer>
      </main>

      {report && <DayReportModal report={report} onClose={() => setReport(null)} />}
      {offline && <WelcomeBackModal reports={offline} onClose={() => setOffline(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
