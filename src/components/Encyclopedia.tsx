import { useEffect, useState } from 'react';
import {
  APARTMENT,
  APARTMENT_STAFF_TIERS,
  BOT_BEHAVIOR_MAX,
  BOT_BUY_MARGIN,
  BRANCH,
  BRANCH_MANAGERS,
  CARDS_PER_SKILL,
  CITY_EVENTS,
  COMPANY_WORK,
  DEFAULT_NPCS,
  EXTRA_TOOLS,
  FOCUS_COST,
  FOCUS_MAX,
  FOCUS_REGEN_MS,
  GOAL_JOB_TARGET,
  JOBS,
  JOBS_PER_DAY,
  MAX_OFFLINE_DAYS,
  NPC_ORDER_TEMPLATES,
  NPC_RULES,
  ORDER_RULES,
  ORDER_TEMPLATES,
  OWNER_SHIFT_CAPACITY_BONUS,
  PRODUCTS,
  ROASTERY,
  SECOND_SHOP_LEVEL,
  SHOP_TYPES,
  STAFF_TIERS,
  START_CASH,
  STAT_EFFECT_PER_POINT,
  STAT_MAX,
  STAT_MIN,
  STAT_STEP,
  THIRD_SHOP_LEVEL,
  TOOL_POINTS_PER_LEVEL,
  TOOL_UNLOCK_COST,
  TOOLS,
  UNSTAFFED_CAPACITY_FACTOR,
  XP_GOAL,
  XP_PER_DECOR,
  XP_PER_OPEN_SHOP,
  XP_PER_OWNER_SHIFT,
  XP_PER_SHOP_DAY,
  XP_PER_UPGRADE,
} from '../game/data';
import { NAV } from '../navigation';

/** Öffnet die Enzyklopädie von überall, auch aus einem Panel heraus. */
export const HELP_EVENT = 'ladenreich:help';

export function openEncyclopedia(section = 'start'): void {
  window.dispatchEvent(new CustomEvent<string>(HELP_EVENT, { detail: section }));
}

/** Kleiner Verweis auf ein Kapitel der Enzyklopädie. */
export function HelpLink({ section, label = 'Mehr in der Enzyklopädie' }: { section: string; label?: string }) {
  return (
    <button type="button" className="link-btn help-link" onClick={() => openEncyclopedia(section)}>
      {label}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Texte aus den Spielzahlen in src/game/data.ts                       */
/* ------------------------------------------------------------------ */

/** Zahl mit deutschem Format und Euro-Zeichen, z. B. 1.400 €. */
function euro(value: number): string {
  return `${value.toLocaleString('de-DE', { maximumFractionDigits: 2 })} €`;
}

/** Faktor als Prozentzahl, z. B. 0.15 → 15 %. */
function percent(factor: number): string {
  return `${Math.round(factor * 100)} %`;
}

/** Zählt Einheiten mit passender Mehrzahl, z. B. „1 Auftrag“ / „2 Aufträge“. */
function count(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** Aufzählung mit „und“: „A, B und C“. */
function joinDe(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`;
}

/** Aufzählung mit „oder“: „20, 40 oder 60“. */
function orList(items: number[]): string {
  const parts = items.map(String);
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} oder ${parts[parts.length - 1]}`;
}

function productName(id: string): string {
  return PRODUCTS.find((p) => p.id === id)?.name ?? id;
}

function toolEffect(id: string): string {
  return TOOLS.find((t) => t.id === id)?.effect ?? '';
}

function extraToolEffect(id: string): string {
  return EXTRA_TOOLS.find((t) => t.id === id)?.effect ?? '';
}

const jobXp = JOBS.flatMap((job) => [job.safeXp, job.riskyXp, job.riskyFailXp]);
const jobXpMin = Math.min(...jobXp);
const jobXpMax = Math.max(...jobXp);
const regenMinutes = Math.round(FOCUS_REGEN_MS / 60000);
const cityEvent = CITY_EVENTS[0];
const cityTraffic = Math.round((cityEvent.trafficFactor - 1) * 100);
const botBuyMin = Math.round(BOT_BUY_MARGIN.base * 100);
const botBuyMax = Math.round((BOT_BUY_MARGIN.base + BOT_BUY_MARGIN.perActivity * BOT_BEHAVIOR_MAX) * 100);
const orderTemplateList = ORDER_TEMPLATES.map((t) => `${t.quantity} ${productName(t.productId)} für ${euro(t.reward)}`);
const orderDeadline =
  ORDER_RULES.deadlineDays === 1 ? 'mit dem nächsten Welt-Tag' : `nach ${count(ORDER_RULES.deadlineDays, 'Tag', 'Tagen')}`;
const staffList = STAFF_TIERS.map((t) => `${t.label} (${euro(t.hireCost)} einstellen, ${euro(t.wage)} Lohn)`);
const branchProfiles = BRANCH_MANAGERS.map((m) => `${m.name} (${euro(m.hireCost)}, ${euro(m.wage)}/Tag)`);
const aptStaffList = APARTMENT_STAFF_TIERS.map(
  (t) => `${t.label}: ${euro(t.hireCost)} einstellen, ${euro(t.wage)} Lohn, +${t.trainingPerDay} Training/Tag`,
);
const aptUpgrades = APARTMENT.upgradeCosts.map((cost, i) => `Stufe ${i + 2} kostet ${euro(cost)}`);
const cwSales = COMPANY_WORK.training.sales ?? 0;
const cwLogistics = COMPANY_WORK.training.logistics ?? 0;
const companyWorkTraining =
  cwSales === cwLogistics
    ? `je +${cwSales} Training für Verkauf und Logistik`
    : `+${cwSales} Training für Verkauf und +${cwLogistics} für Logistik`;

interface Chapter {
  id: string;
  label: string;
  title: string;
  entries: { term: string; text: string }[];
}

/** Alle Regeln und Begriffe kompakt an einem Ort. Die Panels selbst bleiben kurz. */
export const ENCYCLOPEDIA: Chapter[] = [
  {
    id: 'start',
    label: 'Überblick',
    title: 'Überblick',
    entries: [
      {
        term: 'Ziel',
        text: `Baue aus ${euro(START_CASH)} Startkapital ein Unternehmen mit Betrieben auf. Jeder Tag endet mit einem Bericht, du kannst so viele Tage spielen, wie du willst.`,
      },
      {
        term: 'Kasse',
        text: 'Dein Geld für Betriebe, Personal, Ware und Gebühren. Die Kasse steht oben immer sichtbar.',
      },
      {
        term: 'Level und XP',
        text: `XP bekommst du für Aufträge (${jobXpMin}–${jobXpMax}), Verkaufstage (${XP_PER_SHOP_DAY} je Betrieb), deine eigene Schicht (${XP_PER_OWNER_SHIFT}), Tagesziele (${XP_GOAL}), Umbauten (${XP_PER_DECOR}), Betriebe eröffnen (${XP_PER_OPEN_SHOP}) und den Ausbau zum Laden (${XP_PER_UPGRADE}). Pro Levelaufstieg gibt es ${count(TOOL_POINTS_PER_LEVEL, 'Werkzeugpunkt', 'Werkzeugpunkte')}. Ab Level ${SHOP_TYPES.shop.requiredLevel} wird aus dem Kramstand ein Laden, ab Level ${SECOND_SHOP_LEVEL} öffnest du einen zweiten Betrieb, ab Level ${THIRD_SHOP_LEVEL} einen dritten. Offline gibt es kein XP.`,
      },
      {
        term: 'Tag abschließen',
        text: `Rechnet Verkauf, Miete, Löhne, Fokus und XP ab. Danach wählst du im Bericht ein Tagesziel für morgen: Umsatz oder ${count(GOAL_JOB_TARGET, 'Auftrag', 'Aufträge')} erledigen, je +${XP_GOAL} XP.`,
      },
      {
        term: 'Pause',
        text: `Ohne dich laufen deine Betriebe weiter. Bis zu ${MAX_OFFLINE_DAYS} Tage werden nachgeholt, ohne XP. Danach ist der Fokus wieder voll.`,
      },
      {
        term: 'Bedienung',
        text: `Unten stehen ${NAV.length} Bereiche: ${joinDe(NAV.map((m) => m.label))}. Darüber wechseln die Unter-Tabs. Über „Menü“ im Kopfbereich erreichst du alle Seiten, über „Enzyklopädie“ dieses Nachschlagewerk. Dein Spielstand liegt auf dem Server; Export und Import findest du unten auf der Seite.`,
      },
    ],
  },
  {
    id: 'focus',
    label: 'Fokus & Punkte',
    title: 'Fokus und Punkte',
    entries: [
      {
        term: 'Fokus',
        text: `Höchstens ${FOCUS_MAX} Punkte. Alle ${regenMinutes} Minuten kommt ein Punkt dazu, auch offline. Ein Auftrag, eine Firmenschicht oder deine Schicht in einem Betrieb kostet ${FOCUS_COST} Fokus. Fokus kann man nicht kaufen.`,
      },
      {
        term: 'Werkzeugpunkte',
        text: `Jeder Levelaufstieg bringt ${count(TOOL_POINTS_PER_LEVEL, 'Werkzeugpunkt', 'Werkzeugpunkte')}. Damit schaltest du unter Personal → Werkzeuge ein Werkzeug frei (${count(TOOL_UNLOCK_COST, 'Punkt', 'Punkte')} pro Werkzeug).`,
      },
      {
        term: 'Fähigkeiten',
        text: `Verkauf, Handwerk, Logistik und Finanzen starten bei ${STAT_MIN} und reichen bis ${STAT_MAX}. Je ${count(STAT_STEP, 'Trainingspunkt', 'Trainingspunkte')} gibt es eine Stufe mehr. Training bekommst du durch Firmenarbeit und Personal im Appartement.`,
      },
    ],
  },
  {
    id: 'freelancer',
    label: 'Freelancer',
    title: 'Freelancer',
    entries: [
      {
        term: 'Auftragsbrett',
        text: `${JOBS_PER_DAY} Aufträge stehen jeden Tag zur Wahl. Jeder kostet ${FOCUS_COST} Fokus. Sicher zahlt weniger und klappt immer. Riskant zahlt mehr, kann aber danebengehen; beide Ausgänge stehen vorher auf der Karte.`,
      },
      {
        term: 'Kontaktkarten',
        text: `Nach ${CARDS_PER_SKILL} erfolgreichen Aufträgen derselben Art bekommst du 1 Kontaktkarte. Sie verstärkt einen Betrieb für einen Tag: mehr Kunden, Anziehung, Kapazität oder weniger Miete.`,
      },
      {
        term: 'Firmenarbeit',
        text: `Mit eigenem Betrieb arbeitest du unter Freelancer → Firmenarbeit: ${FOCUS_COST} Fokus gibt +${COMPANY_WORK.xp} XP und ${companyWorkTraining}.`,
      },
      {
        term: 'Stadtpuls',
        text: `An Stadtpuls-Tagen bringen Aufträge +${euro(cityEvent.jobBonusPay)} und +${cityEvent.jobBonusXp} XP extra.`,
      },
    ],
  },
  {
    id: 'shops',
    label: 'Geschäfte',
    title: 'Geschäfte',
    entries: [
      {
        term: 'Betriebe',
        text: `Ein Kramstand kostet ${euro(SHOP_TYPES.cart.setupCost)}. Ein Laden kostet ${euro(SHOP_TYPES.shop.setupCost)} und braucht Level ${SHOP_TYPES.shop.requiredLevel}. Den zweiten Betrieb öffnest du ab Level ${SECOND_SHOP_LEVEL}, den dritten ab Level ${THIRD_SHOP_LEVEL}.`,
      },
      {
        term: 'Standort',
        text: 'Jeder Standort hat Miete, Laufkundschaft, Preisniveau und Kundenmix. Ein Umzug kostet eine Gebühr und setzt die Preise auf den Tipp.',
      },
      {
        term: 'Preise',
        text: 'Preis und Preisniveau bestimmen Nachfrage und Zufriedenheit. Der Tipp-Preis ist ein guter Start. Einkaufspreis und Marge stehen an jedem Produkt.',
      },
      {
        term: 'Aufmachung',
        text: 'Umbauten erhöhen die Anziehung und damit den Kundenstrom. Jede Stufe kostet Geld und Unterhalt, zurückbauen bringt kein Geld zurück.',
      },
      {
        term: 'Deine Schicht',
        text: `Ohne Personal und ohne deine Schicht läuft ein Betrieb nur mit ${percent(UNSTAFFED_CAPACITY_FACTOR)} Kapazität. Deine Schicht bringt +${percent(OWNER_SHIFT_CAPACITY_BONUS)} Kapazität und mehr Anziehung, kostet ${FOCUS_COST} Fokus am Tagesende.`,
      },
      {
        term: 'Personal im Betrieb',
        text: `${joinDe(staffList)} bringen mehr Kapazität und Zufriedenheit. Lohn wird beim Tagesabschluss fällig.`,
      },
      {
        term: 'Live-Vorschau',
        text: 'Regler für Preisniveau, Umbau und Schicht zeigen Kunden, Zufriedenheit und Gewinn sofort. Erst „Übernehmen“ ändert den Betrieb.',
      },
      {
        term: 'Verkaufstag',
        text: `Jeder Betrieb verkauft täglich so viel, wie Nachfrage und Kapazität zulassen. Umsatz minus Einkauf, Miete, Löhne und Unterhalt ergibt den Gewinn. Bei Verkauf gibt es ${XP_PER_SHOP_DAY} XP.`,
      },
    ],
  },
  {
    id: 'branch',
    label: 'Filialen',
    title: 'Filialen und Filialleitung',
    entries: [
      {
        term: 'Filialleitung',
        text: `Dein zweiter und dritter Betrieb läuft mit einer Leitung. ${BRANCH_MANAGERS.length} Profile: ${joinDe(branchProfiles)}. Jedes Profil hat eine Stärke und eine Schwäche.`,
      },
      {
        term: 'Leitplanken',
        text: `Du stellst Preisniveau (${BRANCH.priceLevelMin}–${BRANCH.priceLevelMax} %), Sortiment (${BRANCH.minProducts}–${BRANCH.maxProducts} Produkte) und Lagerbudget (${euro(BRANCH.budgetMin)} bis ${euro(BRANCH.budgetMax)} pro Tag) ein. Die Leitung kauft und verkauft selbst, du zahlst ihren Lohn bei jedem Tagesabschluss.`,
      },
      {
        term: 'Ausnahme-Karten',
        text: `Pro Tag kommt eine Karte, jeden ${BRANCH.secondCardEvery}. Tag sind es zwei; höchstens ${BRANCH.maxOpenCards} sind offen. Bezahlen kostet sofort Geld. Ohne Bezahlen gilt die Wirkung beim nächsten Tagesabschluss.`,
      },
    ],
  },
  {
    id: 'market',
    label: 'Warenbörse',
    title: 'Warenbörse (Weltmarkt)',
    entries: [
      {
        term: 'Weltmarkt',
        text: 'Bots und Spieler bieten Waren an. Kaufst du Ware, landet sie in deinem Handelslager. Das Handelslager ist getrennt vom Regal deiner Betriebe.',
      },
      {
        term: 'Ware anbieten',
        text: `Du kannst nur Ware aus deinem Handelslager anbieten. Bots kaufen Angebote unter ihrer Preisgrenze (Einkaufspreis +${botBuyMin} bis ${botBuyMax} %). Günstigere Angebote sind schneller dran.`,
      },
      {
        term: 'Gewinn',
        text: 'Vergleiche den Preis je Stück mit dem Einkaufspreis. Günstig einkaufen und teurer verkaufen bringt Gewinn.',
      },
      {
        term: 'Handelsware',
        text: 'Ware aus dem Handelslager brauchst du auch für Lieferungen in der Auftragsbörse.',
      },
    ],
  },
  {
    id: 'orders',
    label: 'Auftragsbörse',
    title: 'Auftragsbörse',
    entries: [
      {
        term: 'Vorlagen',
        text: `${ORDER_TEMPLATES.length} feste Vorlagen: ${joinDe(orderTemplateList)}. Es gibt keine freien Preise und keinen Freitext.`,
      },
      {
        term: 'Einstellen',
        text: `Du stellst ${count(ORDER_RULES.maxOwnPerDay, 'Auftrag', 'Aufträge')} pro Tag ein. Der Lohn geht sofort in Treuhand, dazu kommen ${percent(ORDER_RULES.feeRate)} Einstellgebühr. Läuft der Auftrag ab, kommt der Lohn zurück; die Gebühr bleibt.`,
      },
      {
        term: 'Annehmen',
        text: `Du nimmst höchstens ${count(ORDER_RULES.maxTakenPerDay, 'Auftrag', 'Aufträge')} pro Tag an. Die Ware kommt aus deinem Handelslager und geht an den Einsteller, der Lohn an dich. Eigene Aufträge kannst du nicht selbst annehmen.`,
      },
      {
        term: 'Frist',
        text: `Die Frist endet ${orderDeadline}.`,
      },
      {
        term: 'NPC-Aufträge',
        text: `Ist die Börse leer, springen NPC-Aufträge ein: ${joinDe(NPC_ORDER_TEMPLATES.map((t) => t.buyerName))}.`,
      },
    ],
  },
  {
    id: 'team',
    label: 'Personal',
    title: 'Personal und Appartement',
    entries: [
      {
        term: 'Fähigkeiten',
        text: `Je Punkt über ${STAT_MIN}: Verkauf +${percent(STAT_EFFECT_PER_POINT)} Nachfrage und Zufriedenheit, Handwerk −${percent(STAT_EFFECT_PER_POINT)} Aufmachung und Umbau, Logistik +${percent(STAT_EFFECT_PER_POINT)} Kapazität, Finanzen −${percent(STAT_EFFECT_PER_POINT)} Miete, Löhne und Unterhalt.`,
      },
      {
        term: 'Training',
        text: `Firmenarbeit trainiert Verkauf und Logistik. Personal im Appartement trainiert jeden Tag eine Fähigkeit. ${count(STAT_STEP, 'Trainingspunkt', 'Trainingspunkte')} bringen eine Stufe mehr.`,
      },
      {
        term: 'Personal im Appartement',
        text: `${joinDe(aptStaffList)}. Lohn wird beim Tagesabschluss abgezogen.`,
      },
      {
        term: 'Appartement',
        text: `Stufe 1 hat ${APARTMENT.baseSlots} Plätze. Jede weitere Stufe bringt ${count(APARTMENT.slotsPerLevel, 'Platz', 'Plätze')} mehr: ${joinDe(aptUpgrades)}.`,
      },
    ],
  },
  {
    id: 'tools',
    label: 'Werkzeuge',
    title: 'Werkzeuge',
    entries: [
      {
        term: 'Regel',
        text: `Jedes Werkzeug kostet ${count(TOOL_UNLOCK_COST, 'Werkzeugpunkt', 'Werkzeugpunkte')} und ändert eine Regel oder zeigt mehr an. Es gibt keine Prozentboni auf den Umsatz.`,
      },
      {
        term: 'Kundenblick',
        text: toolEffect('sales'),
      },
      {
        term: 'Sauberer Aufbau',
        text: toolEffect('craft'),
      },
      {
        term: 'Lieferfenster',
        text: toolEffect('logistics'),
      },
      {
        term: 'Kassenblick',
        text: toolEffect('finance'),
      },
      {
        term: 'Preisblick',
        text: extraToolEffect('marginEye'),
      },
      {
        term: 'Werkzeugkiste',
        text: extraToolEffect('craftKit'),
      },
    ],
  },
  {
    id: 'city',
    label: 'Stadt',
    title: 'Stadt und Speziales',
    entries: [
      {
        term: 'Stadtpuls',
        text: `Im Wochenrhythmus gibt es ein Event an bestimmten Standorten: ${cityTraffic} % mehr Kundenstrom, anderer Kundenmix und pro Auftrag +${euro(cityEvent.jobBonusPay)} und +${cityEvent.jobBonusXp} XP.`,
      },
      {
        term: 'Wochenprojekt',
        text: 'Jede Woche bittet die Stadt um eine Lieferung. Selbst liefern bringt mehr Geld und XP, das Produkt muss dafür im Sortiment liegen. Einen Partner beauftragen kostet eine Gebühr und klappt immer. Die Frist endet mit der Woche.',
      },
      {
        term: 'NPC-Läden',
        text: `${DEFAULT_NPCS.length} benannte Läden (${joinDe(DEFAULT_NPCS.map((n) => n.name))}) haben feste Preise. In festen Läden sind Kunden mit deinem Preis bis +${percent(NPC_RULES.tolerance)} über dem NPC-Preis zufrieden; teurer heißt: sie kaufen beim Nachbarn. Einmal pro Woche senkt ein Laden seinen Preis ${Math.abs(NPC_RULES.weeklyPromoPercent)} % für ${count(NPC_RULES.promoDays, 'Tag', 'Tage')}.`,
      },
      {
        term: 'Überlauf-Aufträge',
        text: `Ab einem festen Laden fragen NPC-Läden alle ${NPC_RULES.overflowEveryDays} Tage nach Hilfe: ein sicherer Auftrag pro Tag, ${NPC_RULES.overflowUnits} Stück, ${NPC_RULES.overflowXp} XP, kostet ${FOCUS_COST} Fokus.`,
      },
      {
        term: 'Rösterei',
        text: `Ab Level ${ROASTERY.requiredLevel} für ${euro(ROASTERY.setupCost)}. Sie liefert Kaffee an deine Betriebe: günstiger als der Einkauf und mehr Anziehung. Wähle ${orList(ROASTERY.quantities)} Tassen, Qualität und Röstung. Sie wirkt nur in Betrieben mit Kaffee im Regal.`,
      },
    ],
  },
];

interface Props {
  section: string;
  onClose: () => void;
  onStartTutorial: () => void;
}

export function EncyclopediaModal({ section, onClose, onStartTutorial }: Props) {
  const initial = ENCYCLOPEDIA.some((c) => c.id === section) ? section : 'start';
  const [active, setActive] = useState(initial);

  useEffect(() => {
    setActive(ENCYCLOPEDIA.some((c) => c.id === section) ? section : 'start');
  }, [section]);

  const chapter = ENCYCLOPEDIA.find((c) => c.id === active) ?? ENCYCLOPEDIA[0];

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal encyclopedia-modal" role="dialog" aria-modal="true" aria-labelledby="encyclopedia-title">
        <div className="panel-head">
          <h2 id="encyclopedia-title">Enzyklopädie</h2>
          <button className="link-btn" onClick={onClose}>
            Schließen
          </button>
        </div>
        <p className="muted small">Alle Regeln und Begriffe kurz erklärt.</p>

        <div className="ency-chips" role="tablist" aria-label="Kapitel">
          {ENCYCLOPEDIA.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === chapter.id}
              className={`ency-chip ${item.id === chapter.id ? 'ency-chip-active' : ''}`}
              onClick={() => setActive(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="ency-body" role="tabpanel" aria-label={chapter.title}>
          <h3 className="ency-chapter-title">{chapter.title}</h3>
          {chapter.entries.map((entry) => (
            <div key={entry.term} className="ency-entry">
              <h3>{entry.term}</h3>
              <p>{entry.text}</p>
            </div>
          ))}
        </div>

        <div className="ency-foot">
          <button type="button" className="btn btn-secondary btn-mini" onClick={onStartTutorial}>
            Tutorial starten
          </button>
          <button type="button" className="btn btn-primary btn-mini" onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
}
