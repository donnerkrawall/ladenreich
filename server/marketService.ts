import { randomUUID } from 'node:crypto';
import type { GameState } from '../src/game/types';
import { round2 } from '../src/game/engine';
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

export { MARKET, stockOf };
