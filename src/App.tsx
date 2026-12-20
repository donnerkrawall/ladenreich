import { useCallback, useEffect, useState } from 'react';
import './styles.css';
import { FOCUS_MAX, ONBOARDING_STEPS, TOOLS } from './game/data';
import {
  createPlayer,
  exportText,
  fetchWorld,
  importText,
  loadStoredSession,
  loginPlayer,
  resetPlayer,
  resumeSession,
  sendAction,
  storeSession,
  type PlayerResponse,
  type Session,
  type WorldBundle,
  type WorldSnapshot,
} from './api';
import {
  formatMoney,
  levelFromXp,
  maxShops,
  nextStepHint,
  focusRegenRemainingMs,
  xpProgress,
} from './game/engine';
import type { Act, PlayerAction } from './game/actions';
import type { MarketStock } from './game/market';
import type { BrakeAction, DailyGoal, DayReport, GameState } from './game/types';
import {
  ApartmentsPage,
  ApartmentStaffPage,
  CompanyWorkPage,
  HomeStart,
  HqOverview,
  StreetPage,
  WarehousePage,
} from './components/Dashboard';
import { ShopsPanel } from './components/ShopsPanel';
import { BranchPanel } from './components/BranchPanel';
import { OrderBoardPanel } from './components/OrderBoardPanel';
import { JobsPanel } from './components/JobsPanel';
import { SkillsPanel } from './components/SkillsPanel';
import { WeltPanel } from './components/WeltPanel';
import { DayReportModal, WelcomeBackModal } from './components/Modals';
import { EncyclopediaModal, HELP_EVENT } from './components/Encyclopedia';
import { TutorialModal, TutorialPrompt } from './components/Tutorial';
import { NAV, defaultSub, navMain, targetFor, type MainTab, type SubTab, type Tab } from './navigation';

export type { Tab } from './navigation';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [world, setWorld] = useState<WorldSnapshot | null>(null);
  const [stock, setStock] = useState<MarketStock>({});
  const [nameDraft, setNameDraft] = useState('');
  const [passwordDraft, setPasswordDraft] = useState('');
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [starting, setStarting] = useState(false);
  const [mainTab, setMainTab] = useState<MainTab>('home');
  const [subTab, setSubTab] = useState<SubTab>('start');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuCategory, setMenuCategory] = useState<MainTab | null>(null);
  const [report, setReport] = useState<DayReport | null>(null);
  const [offline, setOffline] = useState<DayReport[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [encyclopedia, setEncyclopedia] = useState<{ section: string } | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialPromptDismissed, setTutorialPromptDismissed] = useState(false);
  const [transfer, setTransfer] = useState<'export' | 'import' | null>(null);
  const [importValue, setImportValue] = useState('');
  const [exportValue, setExportValue] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const go = useCallback((main: MainTab, sub?: SubTab) => {
    setMainTab(main);
    setSubTab(sub ?? defaultSub(main));
    setMenuOpen(false);
  }, []);

  const navigate = useCallback((tab: Tab) => {
    const target = targetFor(tab);
    setMainTab(target.main);
    setSubTab(target.sub);
  }, []);

  const applyResponse = useCallback((res: PlayerResponse, nextSession?: Session) => {
    if (nextSession) setSession(nextSession);
    setState(res.state);
    setWorld(res.world);
    setStock(res.stock ?? {});
    if (res.report) setReport(res.report);
    if (res.offlineReports && res.offlineReports.length > 0) setOffline(res.offlineReports);
  }, []);

  // Beim Start: gespeicherte Sitzung beim Server wieder aufnehmen.
  useEffect(() => {
    const stored = loadStoredSession();
    if (!stored) {
      setBooting(false);
      return;
    }
    resumeSession(stored)
      .then((res) => {
        applyResponse(res, stored);
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'Der Server ist nicht erreichbar.';
        if (message.includes('Anmeldung ungültig')) {
          storeSession(null);
        } else {
          setBootError(message);
        }
      })
      .finally(() => setBooting(false));
  }, [applyResponse]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 20000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Panels öffnen die Enzyklopädie über ein kleines Ereignis.
  useEffect(() => {
    const onHelp = (event: Event) => {
      const section = (event as CustomEvent<string | undefined>).detail ?? 'start';
      setEncyclopedia({ section });
    };
    window.addEventListener(HELP_EVENT, onHelp);
    return () => window.removeEventListener(HELP_EVENT, onHelp);
  }, []);

  const refreshWorld = useCallback(async () => {
    if (!session) return;
    try {
      const bundle = await fetchWorld(session);
      setWorld(bundle.world);
      setStock(bundle.stock);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Welt konnte nicht geladen werden.');
    }
  }, [session]);

  // Solange der Markt-Bereich offen ist, regelmäßig den Stand der anderen Spieler holen.
  useEffect(() => {
    if (mainTab !== 'market' || !session) return;
    void refreshWorld();
    const timer = window.setInterval(() => void refreshWorld(), 12000);
    return () => window.clearInterval(timer);
  }, [mainTab, session, refreshWorld]);

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    setBootError(null);
    try {
      if (authMode === 'login') {
        if (!nameDraft.trim()) {
          setBootError('Bitte deinen Namen eingeben.');
          return;
        }
        const loggedIn = await loginPlayer(nameDraft.trim(), passwordDraft);
        const nextSession: Session = { playerId: loggedIn.playerId, token: loggedIn.token, playerName: loggedIn.playerName };
        applyResponse(loggedIn.response, nextSession);
      } else {
        const created = await createPlayer(nameDraft.trim(), passwordDraft);
        const nextSession: Session = { playerId: created.playerId, token: created.token, playerName: created.playerName };
        applyResponse(created.response, nextSession);
      }
      setPasswordDraft('');
      go('home', 'start');
    } catch (error) {
      setBootError(error instanceof Error ? error.message : 'Start hat nicht geklappt.');
    } finally {
      setStarting(false);
    }
  };

  const handleLogout = () => {
    storeSession(null);
    setSession(null);
    setState(null);
    setWorld(null);
    setStock({});
    setReport(null);
    setOffline(null);
    setToast(null);
    setTransfer(null);
    setEncyclopedia(null);
    setTutorialOpen(false);
    setTutorialPromptDismissed(false);
    setAuthMode('login');
    setPasswordDraft('');
  };

  const act: Act = (action: PlayerAction) => {
    if (!session) return;
    void (async () => {
      try {
        const res = await sendAction(session, action);
        setState(res.state);
        setWorld(res.world);
        setStock(res.stock ?? {});
        if (res.report) setReport(res.report);
      } catch (error) {
        setToast(error instanceof Error ? error.message : 'Das hat nicht geklappt.');
      }
    })();
  };

  const handleChooseGoal = (goal: DailyGoal) => {
    act({ type: 'setDailyGoal', goal });
    setReport(null);
  };

  const handleBrakeAction = (action: BrakeAction) => {
    act({ type: 'brake', action });
    setReport(null);
    setToast('Erledigt.');
  };

  const openTransfer = async (kind: 'export' | 'import') => {
    setImportValue('');
    setExportValue('');
    setTransfer(kind);
    if (kind === 'export' && session) {
      try {
        setExportValue(await exportText(session));
      } catch (error) {
        setToast(error instanceof Error ? error.message : 'Export hat nicht geklappt.');
      }
    }
  };

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(exportValue)
        .then(() => setToast('Spielstand kopiert.'))
        .catch(() => setToast('Kopieren hat nicht geklappt. Markiere den Text bitte selbst.'));
    } else {
      setToast('Kopieren geht in diesem Browser nicht. Markiere den Text bitte selbst.');
    }
  };

  const handleImport = async () => {
    if (!session) return;
    try {
      const res = await importText(session, importValue);
      applyResponse(res);
      setTransfer(null);
      setImportValue('');
      setReport(null);
      setOffline(null);
      go('home', 'start');
      setToast('Spielstand geladen.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Der Text passt nicht zu Ladenreich.');
    }
  };

  const handleReset = async () => {
    if (!session) return;
    if (!window.confirm('Wirklich neu starten? Dein Spielstand auf dem Server wird gelöscht.')) return;
    try {
      const res = await resetPlayer(session);
      applyResponse(res);
      setReport(null);
      setOffline(null);
      go('home', 'start');
      setToast('Neues Spiel gestartet.');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Zurücksetzen hat nicht geklappt.');
    }
  };

  const handleBundle = (bundle: WorldBundle) => {
    setWorld(bundle.world);
    setStock(bundle.stock);
  };

  if (booting) {
    return (
      <div className="app">
        <main className="container">
          <section className="panel start-panel">
            <h2>Ladenreich</h2>
            <p className="muted">Verbinde mit dem Server …</p>
          </section>
        </main>
      </div>
    );
  }

  if (!session || !state) {
    return (
      <div className="app app-auth">
        <main className="container">
          <section className="auth-sheet">
            <div className="auth-intro">
              <div className="brand">
                <span className="brand-name brand-name-large">Ladenreich</span>
                <span className="brand-sub">Prototyp 0.4 · MMO mit Server und Datenbank</span>
              </div>
              <p className="auth-lead">
                Spiele mit fünf Bots in einer geteilten Welt. Lege ein Konto mit Name und Passwort an oder melde dich an.
              </p>
              <ul className="auth-facts">
                <li>
                  <strong>Ein Konto</strong> für alle Browser. Dein Spielstand liegt auf dem Server.
                </li>
                <li>
                  <strong>Fünf Bots</strong> handeln jeden Tag mit dir auf dem Markt.
                </li>
                <li>
                  <strong>Ein Spieltag</strong> in wenigen Minuten. Deine Betriebe laufen weiter.
                </li>
              </ul>
            </div>
            <div className="auth-form">
              <div className="auth-switch">
                <button
                  type="button"
                  className={`auth-tab ${authMode === 'register' ? 'auth-active' : ''}`}
                  onClick={() => {
                    setAuthMode('register');
                    setBootError(null);
                  }}
                >
                  Neues Konto
                </button>
                <button
                  type="button"
                  className={`auth-tab ${authMode === 'login' ? 'auth-active' : ''}`}
                  onClick={() => {
                    setAuthMode('login');
                    setBootError(null);
                  }}
                >
                  Anmelden
                </button>
              </div>
              <div className="start-row">
                <input
                  className="welt-input"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder={authMode === 'register' ? 'Dein Name (leer = automatisch)' : 'Dein Name'}
                  aria-label="Spielername"
                  maxLength={24}
                  autoComplete="username"
                />
                <input
                  className="welt-input"
                  type="password"
                  value={passwordDraft}
                  onChange={(e) => setPasswordDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !starting) void handleStart();
                  }}
                  placeholder={authMode === 'register' ? 'Passwort (mind. 4 Zeichen)' : 'Passwort'}
                  aria-label="Passwort"
                  maxLength={100}
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                />
                <button className="btn btn-primary" disabled={starting} onClick={() => void handleStart()}>
                  {starting ? 'Bitte warten …' : authMode === 'register' ? 'Spiel starten' : 'Anmelden'}
                </button>
              </div>
              {bootError && <div className="inline-error small">{bootError}</div>}
              <p className="muted small">Dein Fortschritt liegt auf dem Server. Dein Passwort schützt deinen Namen.</p>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const progress = xpProgress(state.xp);
  const level = levelFromXp(state.xp);
  const hint = nextStepHint(state);
  const shopLimit = maxShops(state);
  const regenMin = Math.ceil(focusRegenRemainingMs(state, now) / 60000);
  const onboarding = state.onboardingStep < ONBOARDING_STEPS.length ? ONBOARDING_STEPS[state.onboardingStep] : null;
  const showTutorialPrompt = !state.tutorialDone && !tutorialPromptDismissed && !tutorialOpen && !encyclopedia && !report && !offline;

  const currentNav = navMain(mainTab);
  const mainCounts: Partial<Record<MainTab, { count: number; highlight?: boolean }>> = {
    business: state.shops.length > 0 ? { count: state.shops.length } : undefined,
    team: state.skillPoints > 0 ? { count: state.skillPoints, highlight: true } : undefined,
    market: world ? { count: world.players.length } : undefined,
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-name">Ladenreich</span>
            <span className="brand-sub">Prototyp 0.4 · {session.playerName}</span>
          </div>
          <div className="topbar-actions">
            <button
              className="btn btn-ghost"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="main-menu"
            >
              Menü
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => setEncyclopedia({ section: 'start' })}
              aria-expanded={encyclopedia !== null}
            >
              Enzyklopädie
            </button>
            <button className="btn btn-primary" onClick={() => act({ type: 'endDay' })}>
              Tag {state.day} abschließen
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav id="main-menu" className="menu-panel" aria-label="Menü">
            <div className="menu-inner">
              <div className="menu-head">
                <span className="row-title">Kategorien</span>
                <button className="link-btn" onClick={() => setMenuOpen(false)}>Schließen</button>
              </div>
              {NAV.map((cat) => {
                const open = menuCategory === cat.id;
                return (
                  <div key={cat.id} className="menu-category">
                    <button
                      type="button"
                      className="menu-category-btn"
                      aria-expanded={open}
                      onClick={() => setMenuCategory(open ? null : cat.id)}
                    >
                      <span>{cat.label}</span>
                      <span className="menu-mark" aria-hidden="true" />
                    </button>
                    {open && (
                      <div className="menu-subs">
                        {cat.subs.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            className={`menu-sub ${mainTab === cat.id && subTab === sub.id ? 'menu-sub-active' : ''}`}
                            onClick={() => go(cat.id, sub.id)}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main className="container">
        {transfer && (
          <section className="panel help-box">
            <div className="panel-head">
              <h2>{transfer === 'export' ? 'Spielstand exportieren' : 'Spielstand importieren'}</h2>
              <button className="link-btn" onClick={() => setTransfer(null)}>Schließen</button>
            </div>
            {transfer === 'export' ? (
              <>
                <p className="muted small">
                  Kopiere diesen Text und bewahre ihn auf. Mit „Importieren“ kannst du ihn in einem anderen Browser laden.
                </p>
                <textarea
                  readOnly
                  value={exportValue}
                  rows={6}
                  aria-label="Spielstand als Text"
                  className="textarea"
                />
                <div className="actions">
                  <button className="btn btn-secondary btn-mini" onClick={handleCopy}>Text kopieren</button>
                </div>
              </>
            ) : (
              <>
                <p className="muted small">Füge einen exportierten Spielstand ein. Dein aktueller Spielstand auf dem Server wird ersetzt.</p>
                <textarea
                  value={importValue}
                  onChange={(e) => setImportValue(e.target.value)}
                  rows={6}
                  aria-label="Spielstand als Text"
                  placeholder="Spielstand hier einfügen"
                  className="textarea"
                />
                <div className="actions">
                  <button className="btn btn-primary btn-mini" onClick={() => void handleImport()}>Importieren</button>
                </div>
              </>
            )}
          </section>
        )}

        {mainTab === 'home' && subTab === 'start' ? (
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
                <span className="stat-sub">{progress.current} / {progress.needed} XP · {progress.percent} % bis Level {level + 1}</span>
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
        ) : (
          <section className="stats-compact" aria-label="Spielstand">
            <span className="stats-compact-level">
              Level {level} · {progress.percent} % bis Level {level + 1}
            </span>
            <span className={`stats-compact-cash ${state.cash < 0 ? 'bad' : ''}`}>
              Kasse {formatMoney(state.cash)}
            </span>
          </section>
        )}

        <nav className="subtabs" aria-label="Unterbereiche">
          {currentNav.subs.map((s) => (
            <button
              key={s.id}
              className={`subtab ${subTab === s.id ? 'subtab-active' : ''}`}
              aria-current={subTab === s.id ? 'page' : undefined}
              onClick={() => go(mainTab, s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>

        {mainTab === 'home' && subTab === 'start' && (
          <HomeStart
            state={state}
            stock={stock}
            hint={hint}
            onGo={navigate}
            onNavigate={go}
            onboarding={onboarding}
            onSkipOnboarding={() => act({ type: 'skipOnboarding' })}
            onStartTutorial={() => {
              setTutorialPromptDismissed(true);
              setTutorialOpen(true);
            }}
          />
        )}
        {mainTab === 'home' && subTab === 'hq' && <HqOverview state={state} act={act} onGo={navigate} />}
        {mainTab === 'home' && subTab === 'street' && <StreetPage state={state} onGo={navigate} />}
        {mainTab === 'home' && subTab === 'warehouse' && <WarehousePage stock={stock} onGo={navigate} />}
        {mainTab === 'business' && subTab === 'branches' && <BranchPanel state={state} act={act} onNavigate={go} />}
        {mainTab === 'business' && subTab !== 'branches' && (
          <ShopsPanel
            state={state}
            act={act}
            onGo={navigate}
            shopLimit={shopLimit}
            section={subTab === 'production' ? 'production' : 'sales'}
          />
        )}
        {mainTab === 'team' && subTab === 'staff' && <ApartmentStaffPage state={state} act={act} onNavigate={go} />}
        {mainTab === 'team' && subTab === 'apartments' && <ApartmentsPage state={state} act={act} />}
        {mainTab === 'team' && subTab === 'tools' && <SkillsPanel state={state} act={act} tools={TOOLS} />}
        {mainTab === 'freelance' && subTab === 'jobs' && <JobsPanel state={state} act={act} onGo={navigate} now={now} />}
        {mainTab === 'freelance' && subTab === 'company' && <CompanyWorkPage state={state} act={act} onNavigate={go} />}
        {mainTab === 'market' && subTab === 'orders' && (
          <OrderBoardPanel
            session={session}
            state={state}
            stock={stock}
            onState={(next) => setState(next)}
            onStock={(next) => setStock(next)}
            onToast={setToast}
          />
        )}
        {mainTab === 'market' && subTab !== 'orders' && world && (
          <WeltPanel
            session={session}
            state={state}
            world={world}
            stock={stock}
            section={subTab === 'players' ? 'players' : subTab === 'admin' ? 'admin' : 'market'}
            onBundle={handleBundle}
            onState={(next) => setState(next)}
            onRefresh={() => void refreshWorld()}
            onToast={setToast}
          />
        )}

        <footer className="footer">
          <span>Ladenreich · Prototyp 0.4 · Spielstand liegt auf dem Server (Datenbank).</span>
          <span>
            <button className="link-btn" onClick={() => void openTransfer('export')}>Exportieren</button>
            {' '}
            <button className="link-btn" onClick={() => void openTransfer('import')}>Importieren</button>
            {' '}
            <button className="link-btn" onClick={() => void handleReset()}>Neu starten</button>
            {' '}
            <button className="link-btn" onClick={handleLogout}>Abmelden</button>
          </span>
        </footer>
      </main>

      <nav className="main-tabs" aria-label="Hauptbereiche">
        <div className="main-tabs-inner">
          {NAV.map((m) => {
            const meta = mainCounts[m.id];
            return (
              <button
                key={m.id}
                className={`main-tab ${mainTab === m.id ? 'main-tab-active' : ''}`}
                aria-label={m.label}
                aria-current={mainTab === m.id ? 'page' : undefined}
                onClick={() => go(m.id)}
              >
                <span>{m.label}</span>
                {meta && (
                  <span className={`tab-count ${meta.highlight ? 'good' : ''}`} aria-hidden="true">{meta.count}</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {report && (
        <DayReportModal
          report={report}
          state={state}
          onClose={() => setReport(null)}
          onChooseGoal={handleChooseGoal}
          onBrakeAction={handleBrakeAction}
          onGo={(nextTab) => {
            setReport(null);
            navigate(nextTab);
          }}
        />
      )}
      {offline && <WelcomeBackModal reports={offline} onClose={() => setOffline(null)} />}
      {showTutorialPrompt && (
        <TutorialPrompt
          onStart={() => {
            setTutorialPromptDismissed(true);
            setTutorialOpen(true);
          }}
          onLater={() => setTutorialPromptDismissed(true)}
        />
      )}
      {tutorialOpen && (
        <TutorialModal
          onClose={() => setTutorialOpen(false)}
          onFinish={() => {
            setTutorialOpen(false);
            act({ type: 'completeTutorial' });
          }}
        />
      )}
      {encyclopedia && (
        <EncyclopediaModal
          section={encyclopedia.section}
          onClose={() => setEncyclopedia(null)}
          onStartTutorial={() => {
            setEncyclopedia(null);
            setTutorialPromptDismissed(true);
            setTutorialOpen(true);
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
