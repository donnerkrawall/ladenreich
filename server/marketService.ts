import { randomUUID } from 'node:crypto';
import type { GameState, OrderBoardView, OrderDeliveryView } from '../src/game/types';
import { formatMoney, getProduct, round2 } from '../src/game/engine';
import {
  MARKET,
  addStock,
  normalizeStock,
  stockOf,
  tradeTotal,
  validateListingInput,
  type MarketListing,
  type MarketStock,
  type MarketTrade,
} from '../src/game/market';
import {
  buildOrderBoardView,
  findNpcOrderTemplate,
  findOrderTemplate,
  orderPostCost,
  orderFee,
  parseNpcOrderId,
} from '../src/game/orders';
import { ORDER_RULES } from '../src/game/data';
import type { Db } from './db/db';
import { repos } from './db/repos';

export class ServiceError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export interface MarketContext {
  db: Db;
  now: () => number;
  worldNow: () => Promise<number>;
  makeId?: () => string;
}

/**
 * Spielermarkt: Angebote einstellen, kaufen, zurückziehen.
 * Jeder Kauf ist eine Transaktion: Angebot sperren, Käufer und Verkäufer belasten/gutschreiben,
 * Handel protokollieren. Käufer und Verkäufer können Menschen oder Bots sein.
 */
export class MarketService {
  constructor(private ctx: MarketContext) {}

  private id(): string {
    return (this.ctx.makeId ?? randomUUID)();
  }

  async createListing(input: {
    playerId: string;
    productId: string;
    quantity: number;
    pricePerUnit: number;
  }): Promise<{ listing: MarketListing; stock: MarketStock }> {
    const quantity = Math.floor(Number(input.quantity));
    const price = Number(input.pricePerUnit);
    return this.ctx.db.transaction(async (tx) => {
      const r = repos(tx);
      const player = await r.players.findById(input.playerId);
      if (!player) throw new ServiceError('Spieler nicht gefunden.', 404);
      const open = await r.market.listingsBySeller(player.id);
      const valid = validateListingInput(player.stock, input.productId, quantity, price, open.length);
      const listingId = this.id();
      await r.market.insertListing({
        id: listingId,
        sellerId: player.id,
        productId: valid.productId,
        quantity: valid.quantity,
        pricePerUnit: valid.pricePerUnit,
      });
      const stock = addStock(player.stock, valid.productId, -valid.quantity);
      await r.players.saveStock(player.id, stock);
      await r.log.add(player.id, 'market.list', valid);
      const listing = await r.market.findListing(listingId);
      if (!listing) throw new ServiceError('Angebot konnte nicht angelegt werden.', 500);
      return { listing, stock };
    });
  }

  async cancelListing(playerId: string, listingId: string): Promise<{ stock: MarketStock }> {
    return this.ctx.db.transaction(async (tx) => {
      const r = repos(tx);
      const listing = await r.market.findListing(listingId, true);
      if (!listing) throw new ServiceError('Dieses Angebot gibt es nicht mehr.', 404);
      if (listing.sellerId !== playerId) throw new ServiceError('Das ist nicht dein Angebot.', 403);
      const seller = await r.players.findById(playerId);
      if (!seller) throw new ServiceError('Spieler nicht gefunden.', 404);
      await r.market.deleteListing(listing.id);
      const stock = addStock(seller.stock, listing.productId, listing.quantity);
      await r.players.saveStock(playerId, stock);
      await r.log.add(playerId, 'market.cancel', { listingId, productId: listing.productId, quantity: listing.quantity });
      return { stock };
    });
  }

  async buyListing(input: {
    buyerId: string;
    listingId: string;
    quantity?: number;
    worldDay?: number;
  }): Promise<{ trade: MarketTrade; buyerState: GameState; buyerStock: MarketStock }> {
    const worldDay = input.worldDay ?? 1;
    return this.ctx.db.transaction(async (tx) => {
      const r = repos(tx);
      const listing = await r.market.findListing(input.listingId, true);
      if (!listing) throw new ServiceError('Dieses Angebot gibt es nicht mehr.', 404);
      if (listing.sellerId === input.buyerId) throw new ServiceError('Du kannst dein eigenes Angebot nicht kaufen.');
      const buyer = await r.players.findById(input.buyerId);
      if (!buyer) throw new ServiceError('Spieler nicht gefunden.', 404);
      const seller = await r.players.findById(listing.sellerId);
      if (!seller) throw new ServiceError('Verkäufer nicht gefunden.', 404);

      const quantity = input.quantity === undefined || input.quantity === null ? listing.quantity : Math.floor(Number(input.quantity));
      if (!Number.isInteger(quantity) || quantity < 1) throw new ServiceError('Die Menge muss mindestens 1 Stück sein.');
      if (quantity > listing.quantity) throw new ServiceError(`So viel liegt nicht im Angebot. Verfügbar: ${listing.quantity} Stück.`);
      const total = tradeTotal(quantity, listing.pricePerUnit);
      if (buyer.state.cash < total) throw new ServiceError('Nicht genug Geld in der Kasse.');

      const buyerState: GameState = { ...buyer.state, cash: round2(buyer.state.cash - total) };
      const sellerState: GameState = { ...seller.state, cash: round2(seller.state.cash + total) };
      const buyerStock = addStock(normalizeStock(buyer.stock), listing.productId, quantity);

      const remaining = listing.quantity - quantity;
      await r.market.updateListingQuantity(listing.id, remaining);
      await r.players.saveStateAndStock(buyer.id, buyerState, buyerStock);
      await r.players.saveState(seller.id, sellerState);

      // Ist das Angebot komplett verkauft, wird es gelöscht; der Handel bleibt ohne Angebots-Verweis erhalten.
      const tradeListingId = remaining > 0 ? listing.id : null;
      const trade: MarketTrade = {
        id: this.id(),
        listingId: tradeListingId,
        buyerId: buyer.id,
        buyerName: buyer.name,
        sellerId: seller.id,
        sellerName: seller.name,
        productId: listing.productId,
        quantity,
        pricePerUnit: listing.pricePerUnit,
        total,
        worldDay,
        createdAt: this.ctx.now(),
      };
      await r.market.insertTrade({
        id: trade.id,
        listingId: tradeListingId,
        buyerId: buyer.id,
        sellerId: seller.id,
        productId: listing.productId,
        quantity,
        pricePerUnit: listing.pricePerUnit,
        total,
        worldDay,
      });
      await r.log.add(buyer.id, 'market.buy', { listingId: listing.id, productId: listing.productId, quantity, total });
      return { trade, buyerState, buyerStock };
    });
  }
}

export interface OrderDeliveredInfo {
  orderId: string;
  creatorName: string;
  isNpc: boolean;
  productId: string;
  quantity: number;
  reward: number;
}

export interface OrderResult {
  state: GameState;
  stock: MarketStock;
  board: OrderBoardView;
  delivered?: OrderDeliveredInfo;
}

/**
 * E2: Spieler-Auftragsbörse. Feste Vorlagen, Lohn im Treuhand, 5 % Einstellgebühr,
 * ein eigener Auftrag und zwei Annahmen pro Welt-Tag. Ist die Börse leer, springen NPC-Aufträge ein.
 */
export class OrderService {
  constructor(private ctx: { db: Db; now: () => number; makeId?: () => string }) {}

  private id(): string {
    return (this.ctx.makeId ?? randomUUID)();
  }

  /** Gibt abgelaufene Aufträge frei: Lohn zurück an den Einsteller, Gebühr bleibt als Geldsenke. */
  private async expireOverdue(worldDay: number): Promise<void> {
    await this.ctx.db.transaction(async (tx) => {
      const r = repos(tx);
      const overdue = await r.orders.listExpiredOpen(worldDay);
      for (const order of overdue) {
        const creator = await r.players.findById(order.creatorId);
        if (creator) {
          const state: GameState = { ...creator.state, cash: round2(creator.state.cash + order.reward) };
          await r.players.saveState(creator.id, state);
        }
        await r.orders.markExpired(order.id);
        await r.log.add(order.creatorId, 'order.expire', {
          orderId: order.id,
          productId: order.productId,
          quantity: order.quantity,
          refund: order.reward,
        });
      }
    });
  }

  async getBoard(playerId: string, worldDay: number): Promise<OrderBoardView> {
    await this.expireOverdue(worldDay);
    const r = repos(this.ctx.db);
    const [open, postedToday, takenToday, recent] = await Promise.all([
      r.orders.listOpenOrders(),
      r.orders.countPostedByCreatorOnDay(playerId, worldDay),
      r.orders.countDeliveriesByTakerOnDay(playerId, worldDay),
      r.orders.recentDeliveries(6),
    ]);
    const deliveries: OrderDeliveryView[] = recent.map((d) => ({
      id: d.id,
      creatorName: d.creatorName,
      productId: d.productId,
      quantity: d.quantity,
      reward: d.reward,
      worldDay: d.worldDay,
    }));
    return buildOrderBoardView({
      worldDay,
      playerId,
      open: open.map((o) => ({
        id: o.id,
        creatorId: o.creatorId,
        creatorName: o.creatorName,
        productId: o.productId,
        quantity: o.quantity,
        reward: o.reward,
        dueWorldDay: o.dueWorldDay,
      })),
      postedToday,
      takenToday,
      deliveries,
    });
  }

  /** Stellt einen festen Auftrag aus der Vorlage ein: Lohn plus 5 % Gebühr gehen sofort in Treuhand. */
  async postOrder(
    playerId: string,
    templateId: string,
    worldDay: number,
  ): Promise<{ state: GameState; stock: MarketStock; board: OrderBoardView }> {
    await this.expireOverdue(worldDay);
    const template = findOrderTemplate(templateId);
    const fee = orderFee(template.reward);
    const total = orderPostCost(template.reward);
    const result = await this.ctx.db.transaction(async (tx) => {
      const r = repos(tx);
      const player = await r.players.findById(playerId);
      if (!player) throw new ServiceError('Spieler nicht gefunden.', 404);
      const postedToday = await r.orders.countPostedByCreatorOnDay(playerId, worldDay);
      if (postedToday >= ORDER_RULES.maxOwnPerDay) {
        throw new ServiceError(`Du kannst pro Tag nur ${ORDER_RULES.maxOwnPerDay === 1 ? 'einen eigenen Auftrag' : `${ORDER_RULES.maxOwnPerDay} eigene Aufträge`} einstellen.`);
      }
      if (player.state.cash < total) {
        throw new ServiceError(
          `Nicht genug Geld. Lohn und Gebühr kosten ${formatMoney(total)} (${formatMoney(template.reward)} Lohn, ${formatMoney(fee)} Gebühr).`,
        );
      }
      const state: GameState = { ...player.state, cash: round2(player.state.cash - total) };
      await r.players.saveState(player.id, state);
      await r.orders.insertOrder({
        id: this.id(),
        creatorId: player.id,
        productId: template.productId,
        quantity: template.quantity,
        reward: template.reward,
        fee,
        createdWorldDay: worldDay,
        dueWorldDay: worldDay + ORDER_RULES.deadlineDays,
      });
      await r.log.add(player.id, 'order.post', {
        templateId: template.id,
        productId: template.productId,
        quantity: template.quantity,
        reward: template.reward,
        fee,
      });
      return { state, stock: normalizeStock(player.stock) };
    });
    const board = await this.getBoard(playerId, worldDay);
    return { ...result, board };
  }

  /** Liefert aus dem Handelslager: Spieler-Auftrag (Lohn aus Treuhand) oder NPC-Auftrag. */
  async deliverOrder(playerId: string, orderId: string, worldDay: number): Promise<OrderResult> {
    await this.expireOverdue(worldDay);
    const result = await this.ctx.db.transaction(async (tx) => {
      const r = repos(tx);
      const taker = await r.players.findById(playerId);
      if (!taker) throw new ServiceError('Spieler nicht gefunden.', 404);
      const takenToday = await r.orders.countDeliveriesByTakerOnDay(playerId, worldDay);
      if (takenToday >= ORDER_RULES.maxTakenPerDay) {
        throw new ServiceError(`Du kannst pro Tag höchstens ${ORDER_RULES.maxTakenPerDay} Aufträge annehmen.`);
      }
      const takerStock = normalizeStock(taker.stock);

      const npc = parseNpcOrderId(orderId);
      if (npc) {
        if (npc.worldDay !== worldDay) throw new ServiceError('Dieser NPC-Auftrag ist abgelaufen.');
        const template = findNpcOrderTemplate(npc.templateId);
        const available = stockOf(takerStock, template.productId);
        if (available < template.quantity) {
          throw new ServiceError(
            `Nicht genug Ware im Handelslager. Du brauchst ${template.quantity} Stück ${getProduct(template.productId).name}, du hast ${available}.`,
          );
        }
        const stock = addStock(takerStock, template.productId, -template.quantity);
        const state: GameState = { ...taker.state, cash: round2(taker.state.cash + template.reward) };
        await r.players.saveStateAndStock(taker.id, state, stock);
        await r.orders.insertDelivery({
          id: this.id(),
          orderId: null,
          npcName: template.buyerName,
          takerId: taker.id,
          productId: template.productId,
          quantity: template.quantity,
          reward: template.reward,
          worldDay,
        });
        await r.log.add(taker.id, 'order.npcDeliver', {
          productId: template.productId,
          quantity: template.quantity,
          reward: template.reward,
          buyer: template.buyerName,
        });
        const delivered: OrderDeliveredInfo = {
          orderId,
          creatorName: template.buyerName,
          isNpc: true,
          productId: template.productId,
          quantity: template.quantity,
          reward: round2(template.reward),
        };
        return { state, stock, delivered };
      }

      const order = await r.orders.findOrder(orderId, true);
      if (!order) throw new ServiceError('Diesen Auftrag gibt es nicht mehr.', 404);
      if (order.status !== 'open') throw new ServiceError('Dieser Auftrag ist schon erledigt.');
      if (order.dueWorldDay < worldDay) throw new ServiceError('Dieser Auftrag ist abgelaufen.');
      if (order.creatorId === playerId) throw new ServiceError('Du kannst deinen eigenen Auftrag nicht annehmen.');
      const available = stockOf(takerStock, order.productId);
      if (available < order.quantity) {
        throw new ServiceError(
          `Nicht genug Ware im Handelslager. Du brauchst ${order.quantity} Stück ${getProduct(order.productId).name}, du hast ${available}.`,
        );
      }
      const creator = await r.players.findById(order.creatorId);
      if (!creator) throw new ServiceError('Der Einsteller dieses Auftrags existiert nicht mehr.', 404);

      const stock = addStock(takerStock, order.productId, -order.quantity);
      const state: GameState = { ...taker.state, cash: round2(taker.state.cash + order.reward) };
      const creatorStock = addStock(normalizeStock(creator.stock), order.productId, order.quantity);
      await r.players.saveStateAndStock(taker.id, state, stock);
      await r.players.saveStock(creator.id, creatorStock);
      await r.orders.markDelivered(order.id, taker.id, worldDay);
      await r.orders.insertDelivery({
        id: this.id(),
        orderId: order.id,
        npcName: null,
        takerId: taker.id,
        productId: order.productId,
        quantity: order.quantity,
        reward: order.reward,
        worldDay,
      });
      await r.log.add(taker.id, 'order.deliver', {
        orderId: order.id,
        productId: order.productId,
        quantity: order.quantity,
        reward: order.reward,
        creator: creator.name,
      });
      await r.log.add(creator.id, 'order.received', {
        orderId: order.id,
        productId: order.productId,
        quantity: order.quantity,
        taker: taker.name,
      });
      const delivered: OrderDeliveredInfo = {
        orderId: order.id,
        creatorName: creator.name,
        isNpc: false,
        productId: order.productId,
        quantity: order.quantity,
        reward: round2(order.reward),
      };
      return { state, stock, delivered };
    });
    const board = await this.getBoard(playerId, worldDay);
    return { ...result, board };
  }
}

export { MARKET, stockOf };
