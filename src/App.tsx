import { useEffect, useState } from 'react';
import './styles.css';
import { FOCUS_MAX, ONBOARDING_STEPS, TOOLS } from './game/data';
import { clearSave, exportState, importState, loadGame, saveState } from './game/save';
import {
  applyBrakeAction,
  createInitialState,
  endDay,
  focusRegenRemainingMs,
  formatMoney,
  levelFromXp,
  maxShops,
  nextStepHint,
  refreshFocus,
  setDailyGoal,
  skipOnboarding,
  xpProgress,
} from './game/engine';
import type { BrakeAction, DailyGoal, DayReport, GameState } from './game/types';
import { Dashboard } from './components/Dashboard';
import { ShopsPanel } from './components/ShopsPanel';
import { JobsPanel } from './components/JobsPanel';
import { SkillsPanel } from './components/SkillsPanel';
import { DayReportModal, WelcomeBackModal } from './components/Modals';

export type Tab = 'overview' | 'shops' | 'jobs' | 'character';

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
  const [transfer, setTransfer] = useState<'export' | 'import' | null>(null);
  const [importText, setImportText] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      setState((current) => refreshFocus(current, t));
    }, 20000);
    return () => window.clearInterval(timer);
  }, []);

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

  const handleChooseGoal = (goal: DailyGoal) => {
    act((s) => setDailyGoal(s, goal));
    setReport(null);
  };

  const handleBrakeAction = (action: BrakeAction) => {
    try {
      setState((current) => applyBrakeAction(current, action));
      setReport(null);
      setToast('Erledigt.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Das hat nicht geklappt.');
    }
  };

  const handleCopy = () => {
    const text = exportState(state);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => setToast('Spielstand kopiert.'))
        .catch(() => setToast('Kopieren hat nicht geklappt. Markiere den Text bitte selbst.'));
    } else {
      setToast('Kopieren geht in diesem Browser nicht. Markiere den Text bitte selbst.');
    }
  };

  const handleImport = () => {
    try {
      const imported = importState(importText, Date.now());
      setState(imported);
      setTransfer(null);
      setImportText('');
      setReport(null);
      setOffline(null);
      setTab('overview');
      setToast('Spielstand geladen.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Der Text passt nicht zu Ladenreich.');
    }
  };

  const handleReset = () => {
    if (!window.confirm('Wirklich neu starten? Dein Spielstand wird gelöscht.')) return;
    clearSave();
    const fresh = createInitialState(Date.now());
    setState(fresh);
    setReport(null);
    setOffline(null);
    setTab('overview');
    setToast('Neues Spiel gestartet.');
  };

  const progress = xpProgress(state.xp);
  const level = levelFromXp(state.xp);
  const hint = nextStepHint(state);
  const shopLimit = maxShops(state);
  const regenMin = Math.ceil(focusRegenRemainingMs(state, now) / 60000);
  const onboarding = state.onboardingStep < ONBOARDING_STEPS.length ? ONBOARDING_STEPS[state.onboardingStep] : null;

  const tabs: { id: Tab; label: string; count?: number; highlight?: boolean }[] = [
    { id: 'overview', label: 'Übersicht' },
    { id: 'shops', label: 'Betriebe', count: state.shops.length > 0 ? state.shops.length : undefined },
    { id: 'jobs', label: 'Aufträge' },
    { id: 'character', label: 'Charakter', count: state.skillPoints > 0 ? state.skillPoints : undefined, highlight: state.skillPoints > 0 },
  ];

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-name">Ladenreich</span>
            <span className="brand-sub">Prototyp 0.3</span>
          </div>
          <div className="topbar-actions">
            <button className="btn btn-ghost" onClick={() => setHelpOpen((v) => !v)} aria-expanded={helpOpen}>
              So funktioniert's
            </button>
            <button className="btn btn-primary" onClick={handleEndDay}>
              Tag {state.day} abschließen
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        {helpOpen && (
          <section className="panel help-box">
            <h2>So funktioniert Ladenreich</h2>
            <ul>
              <li><strong>Fokus</strong> ist deine Tagesgrenze: 4 Punkte, alle 30 Minuten kommt einer dazu. Ein Auftrag oder deine eigene Schicht kostet 1 Fokus.</li>
              <li><strong>Aufträge</strong> stehen auf dem Brett. Wähle sicher oder riskant. Beide Wege geben Geld und XP.</li>
              <li><strong>Betriebe</strong> verkaufen jeden Tag so viel, wie Nachfrage und Kapazität zulassen. Die Live-Vorschau zeigt vorher, was ein Regler ändert.</li>
              <li><strong>Kundenarten</strong> reagieren verschieden: Eilige wollen Tempo, Genießer wollen Aufmachung, Schnäppchenjäger achten auf den Preis.</li>
              <li><strong>Werkzeuge</strong> kosten 1 Punkt pro Levelaufstieg. Sie ändern eine Regel, sie geben keinen Prozentbonus auf den Umsatz.</li>
              <li><strong>Feierabend:</strong> Jeder Tag endet mit einem Bericht. Dort wählst du ein Tagesziel für morgen.</li>
              <li>Deine Betriebe laufen weiter, wenn du nicht da bist. Maximal 7 Tage werden nachgeholt, ohne XP. Der Fokus füllt sich dabei auf.</li>
            </ul>
          </section>
        )}

        {transfer && (
          <section className="panel help-box">
            <div className="panel-head">
              <h2>{transfer === 'export' ? 'Spielstand exportieren' : 'Spielstand importieren'}</h2>
              <button className="link-btn" onClick={() => setTransfer(null)}>Schließen</button>
            </div>
            {transfer === 'export' ? (
              <>
                <p className="muted small">
                  Kopiere diesen Text und bewahre ihn auf. Mit „Importieren“ kannst du ihn in einem anderen Browser wieder laden.
                </p>
                <textarea
                  readOnly
                  value={exportState(state)}
                  rows={6}
                  aria-label="Spielstand als Text"
                  style={{ width: '100%', fontFamily: 'inherit', fontSize: '0.85rem' }}
                />
                <div className="actions">
                  <button className="btn btn-secondary btn-mini" onClick={handleCopy}>Text kopieren</button>
                </div>
              </>
            ) : (
              <>
                <p className="muted small">Füge einen exportierten Spielstand ein. Dein aktueller Spielstand wird ersetzt.</p>
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  rows={6}
                  aria-label="Spielstand als Text"
                  placeholder="Spielstand hier einfügen"
                  style={{ width: '100%', fontFamily: 'inherit', fontSize: '0.85rem' }}
                />
                <div className="actions">
                  <button className="btn btn-primary btn-mini" onClick={handleImport}>Importieren</button>
                </div>
              </>
            )}
          </section>
        )}

        <section className="stats-strip" aria-label="Spielstand">
          <div className="stat">
            <span className="stat-label">Tag</span>
            <span className="stat-value">{state.day}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Kasse</span>
            <span className={`stat-value ${state.cash < 0 ? 'bad' : ''}`}>{formatMoney(state.cash)}</span>
          </div>
          <div className="stat stat-wide">
            <div className="stat-head">
              <span className="stat-label">Level {level}</span>
              <span className="stat-sub">{progress.current} / {progress.needed} XP</span>
            </div>
            <div className="meter" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Erfahrung">
              <div className="meter-fill" style={{ width: `${progress.percent}%` }} />
            </div>
          </div>
          <div className="stat">
            <span className="stat-label">Fokus</span>
            <div className="focus-row">
              <span className="focus-dots" aria-label={`${state.focus} von ${FOCUS_MAX} Fokus`}>
                {Array.from({ length: FOCUS_MAX }).map((_, i) => (
                  <span key={i} className={`focus-dot ${i < state.focus ? 'on' : ''}`} />
                ))}
              </span>
              <span className="stat-sub">
                {state.focus}/{FOCUS_MAX}{state.focus < FOCUS_MAX && regenMin > 0 ? ` · +1 in ${regenMin} Min` : ''}
              </span>
            </div>
          </div>
          <div className="stat">
            <span className="stat-label">Werkzeugpunkte</span>
            <span className={`stat-value ${state.skillPoints > 0 ? 'good' : ''}`}>{state.skillPoints}</span>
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
              {t.count !== undefined && (
                <span className={`tab-count ${t.highlight ? 'good' : ''}`}>{t.count}</span>
              )}
            </button>
          ))}
        </nav>

        {tab === 'overview' && (
          <Dashboard
            state={state}
            hint={hint}
            onGo={setTab}
            act={act}
            onboarding={onboarding}
            onSkipOnboarding={() => act((s) => skipOnboarding(s))}
          />
        )}
        {tab === 'shops' && <ShopsPanel state={state} act={act} onGo={setTab} shopLimit={shopLimit} />}
        {tab === 'jobs' && <JobsPanel state={state} act={act} onGo={setTab} now={now} />}
        {tab === 'character' && <SkillsPanel state={state} act={act} tools={TOOLS} />}

        <footer className="footer">
          <span>Ladenreich · Prototyp 0.3 · Spielstand nur in diesem Browser gespeichert.</span>
          <span>
            <button className="link-btn" onClick={() => { setImportText(''); setTransfer('export'); }}>Exportieren</button>
            {' '}
            <button className="link-btn" onClick={() => { setImportText(''); setTransfer('import'); }}>Importieren</button>
            {' '}
            <button className="link-btn" onClick={handleReset}>Neu starten</button>
          </span>
        </footer>
      </main>

      {report && (
        <DayReportModal
          report={report}
          state={state}
          onClose={() => setReport(null)}
          onChooseGoal={handleChooseGoal}
          onBrakeAction={handleBrakeAction}
          onGo={(nextTab) => {
            setReport(null);
            setTab(nextTab);
          }}
        />
      )}
      {offline && <WelcomeBackModal reports={offline} onClose={() => setOffline(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
