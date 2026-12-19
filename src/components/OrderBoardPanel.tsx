import { useCallback, useEffect, useState } from 'react';
import {
  deliverOrder,
  fetchOrderBoard,
  postOrder,
  type OrderResult,
  type Session,
} from '../api';
import { ORDER_RULES, ORDER_TEMPLATES } from '../game/data';
import { formatMoney, getProduct } from '../game/engine';
import { stockOf, type MarketStock } from '../game/market';
import { orderFee, orderPostCost } from '../game/orders';
import type { GameState, OrderBoardView } from '../game/types';

interface Props {
  session: Session;
  state: GameState;
  stock: MarketStock;
  onState: (state: GameState) => void;
  onStock: (stock: MarketStock) => void;
  onToast: (message: string) => void;
}

function productName(id: string): string {
  try {
    return getProduct(id).name;
  } catch {
    return id;
  }
}

/** E2: Spieler-Auftragsbörse. Feste Vorlagen, Lohn im Treuhand, NPC-Aufträge als Ersatz. */
export function OrderBoardPanel({ session, state, stock, onState, onStock, onToast }: Props) {
  const [board, setBoard] = useState<OrderBoardView | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetchOrderBoard(session);
      setBoard(res.board);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Die Auftragsbörse konnte nicht geladen werden.');
    }
  }, [session, onToast]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  const run = async (fn: () => Promise<OrderResult>, success: (res: OrderResult) => string) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fn();
      onState(res.state);
      onStock(res.stock);
      setBoard(res.board);
      onToast(success(res));
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Das hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  };

  const postedToday = board?.postedToday ?? 0;
  const takenToday = board?.takenToday ?? 0;
  const stockSummary = Object.entries(stock)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => `${qty} × ${productName(id)}`)
    .join(', ');

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <h2>Auftragsbörse</h2>
          <button className="link-btn" onClick={() => void load()}>Aktualisieren</button>
        </div>
        <p className="muted small">
          Spieler stellen feste Gesuche ein, andere liefern aus ihrem Handelslager. Heute eingestellt: {postedToday} von{' '}
          {ORDER_RULES.maxOwnPerDay} · angenommen: {takenToday} von {ORDER_RULES.maxTakenPerDay}.
        </p>

        <div className="subsection">
          <h3>Aufträge annehmen</h3>
          {!board ? (
            <p className="muted">Börse wird geladen …</p>
          ) : (
            <>
              {board.npcFallback && (
                <div className="warn-line">Die Börse ist gerade leer. NPC-Aufträge springen ein.</div>
              )}
              {board.orders.map((order) => {
                const have = stockOf(stock, order.productId);
                const enough = have >= order.quantity;
                const limit = takenToday >= ORDER_RULES.maxTakenPerDay;
                return (
                  <div key={order.id} className="welt-row">
                    <div>
                      <div className="row-title">
                        {order.quantity} × {productName(order.productId)} für {formatMoney(order.reward)}
                      </div>
                      <div className="muted small">
                        von {order.creatorName}
                        {order.isNpc ? ' (NPC)' : order.isOwn ? ' (du)' : ''} · bis Welt-Tag {order.dueWorldDay}
                      </div>
                      <div className="muted small">
                        Dein Lager: {have} von {order.quantity} Stück
                        {order.isOwn ? ' · eigener Auftrag' : enough ? '' : ' · nicht genug Ware'}
                      </div>
                    </div>
                    <div className="actions">
                      <button
                        className="btn btn-primary btn-mini"
                        disabled={busy || order.isOwn || !enough || limit}
                        onClick={() =>
                          void run(
                            () => deliverOrder(session, order.id),
                            (res) => `Geliefert: +${formatMoney(res.delivered?.reward ?? 0)}.`,
                          )
                        }
                      >
                        Liefern ({formatMoney(order.reward)})
                      </button>
                    </div>
                  </div>
                );
              })}
              {board.deliveries.length > 0 && (
                <p className="muted small">
                  Letzte Lieferungen:{' '}
                  {board.deliveries
                    .slice(0, 3)
                    .map((d) => `${d.quantity} × ${productName(d.productId)} an ${d.creatorName}`)
                    .join(' · ')}
                  .
                </p>
              )}
            </>
          )}
        </div>

        <div className="subsection">
          <h3>Eigenen Auftrag einstellen</h3>
          <p className="muted small">
            Nur feste Vorlagen, keine freien Preise und kein Freitext. Der Lohn geht sofort in Treuhand, dazu kommen{' '}
            {Math.round(ORDER_RULES.feeRate * 100)} % Einstellgebühr. Läuft der Auftrag ab, kommt der Lohn zurück; die
            Gebühr bleibt.
          </p>
          {stockSummary ? (
            <p className="muted small">Dein Handelslager: {stockSummary}.</p>
          ) : (
            <p className="muted small">Dein Handelslager ist leer. Kaufe zuerst Ware auf dem Weltmarkt, um liefern zu können.</p>
          )}
          {ORDER_TEMPLATES.map((template) => {
            const fee = orderFee(template.reward);
            const total = orderPostCost(template.reward);
            const blocked = busy || postedToday >= ORDER_RULES.maxOwnPerDay || state.cash < total;
            return (
              <div key={template.id} className="welt-row">
                <div>
                  <div className="row-title">
                    {template.quantity} × {productName(template.productId)}
                  </div>
                  <div className="muted small">
                    Lohn {formatMoney(template.reward)} · Gebühr {formatMoney(fee)} · gesamt {formatMoney(total)}
                  </div>
                </div>
                <div className="actions">
                  <button
                    className="btn btn-secondary btn-mini"
                    disabled={blocked}
                    onClick={() =>
                      void run(
                        () => postOrder(session, template.id),
                        () => `Auftrag eingestellt. ${formatMoney(total)} bezahlt, der Lohn liegt in Treuhand.`,
                      )
                    }
                  >
                    Einstellen ({formatMoney(total)})
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2>So funktioniert die Börse</h2>
        <ul className="plain-list">
          <li>Drei Waren, ein Auftragstyp: feste Mengen und feste Löhne im Band von ±{Math.round(ORDER_RULES.tolerance * 100)} % um den Referenzpreis.</li>
          <li>Pro Tag stellst du einen eigenen Auftrag ein und nimmst höchstens zwei Aufträge an.</li>
          <li>Der Server zieht den Lohn beim Einstellen in Treuhand ein. Auf den Lohn gibt es keine Gebühr.</li>
          <li>Geliefert wird aus dem Handelslager. Die Ware geht an den Einsteller, der Lohn an dich.</li>
          <li>Ist kein Spieler-Auftrag offen, zeigen NPC-Aufträge, was die Stadt gerade braucht.</li>
        </ul>
      </section>
    </div>
  );
}
