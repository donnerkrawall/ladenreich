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
import { HelpLink } from './Encyclopedia';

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

/** Übersetzt den Welt-Tag der Frist in „heute“, „morgen“ oder „in X Tagen“. */
function deadlineText(dueWorldDay: number, worldDay: number): string {
  const days = dueWorldDay - worldDay;
  if (days <= 0) return 'Frist: heute';
  if (days === 1) return 'Frist: morgen';
  return `Frist: in ${days} Tagen`;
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
  const limit = takenToday >= ORDER_RULES.maxTakenPerDay;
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
          Eigene Aufträge heute: {postedToday} von {ORDER_RULES.maxOwnPerDay} · Angenommen heute: {takenToday} von{' '}
          {ORDER_RULES.maxTakenPerDay}.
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
              {limit && (
                <div className="warn-line">Du hast heute schon {ORDER_RULES.maxTakenPerDay} Aufträge angenommen. Morgen gehen wieder zwei.</div>
              )}
              {board.orders.map((order) => {
                const have = stockOf(stock, order.productId);
                const enough = have >= order.quantity;
                return (
                  <div key={order.id} className="welt-row">
                    <div>
                      <div className="row-title">
                        {order.quantity} × {productName(order.productId)} für {formatMoney(order.reward)}
                      </div>
                      <div className="muted small">
                        von {order.creatorName}
                        {order.isNpc ? ' (NPC)' : order.isOwn ? ' (du)' : ''} · {deadlineText(order.dueWorldDay, board.worldDay)}
                      </div>
                      <div className="muted small">
                        Dein Lager: {have} Stück, gebraucht: {order.quantity}
                        {order.isOwn
                          ? ' · eigener Auftrag, du kannst nicht selbst liefern'
                          : enough
                            ? ''
                            : ' · nicht genug Ware'}
                      </div>
                    </div>
                    <div className="actions">
                      {order.isOwn ? (
                        <span className="muted small">Nicht selbst annehmbar</span>
                      ) : (
                        <button
                          className="btn btn-primary btn-mini"
                          disabled={busy || !enough || limit}
                          onClick={() =>
                            void run(
                              () => deliverOrder(session, order.id),
                              (res) => `Geliefert: +${formatMoney(res.delivered?.reward ?? 0)}.`,
                            )
                          }
                        >
                          Liefern ({formatMoney(order.reward)})
                        </button>
                      )}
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
            Feste Vorlage, Lohn in Treuhand, {Math.round(ORDER_RULES.feeRate * 100)} % Gebühr. Läuft er ab, kommt der Lohn
            zurück; die Gebühr bleibt.
          </p>
          {stockSummary ? (
            <p className="muted small">Dein Handelslager: {stockSummary}.</p>
          ) : (
            <p className="muted small">Dein Handelslager ist leer. Kaufe Ware auf dem Weltmarkt.</p>
          )}
          {postedToday >= ORDER_RULES.maxOwnPerDay && (
            <div className="warn-line">Du hast heute schon einen Auftrag eingestellt. Morgen geht wieder einer.</div>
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

        <div className="actions">
          <HelpLink section="orders" label="So funktioniert die Börse" />
        </div>
      </section>
    </div>
  );
}
