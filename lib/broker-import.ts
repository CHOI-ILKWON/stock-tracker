import { StockHolding, Trade } from './types';
import newTransactions from './new-transactions.json';

const incoming = newTransactions as Record<string, Trade[]>;

// Broker records have stable IDs. Do not add a second trade when the same
// transaction was entered manually before this release.
export function mergeBrokerTrades(
  ledger: Record<string, Trade[]>, holdings: StockHolding[]
): Record<string, Trade[]> {
  const merged = { ...ledger };
  for (const [holdingId, brokerTrades] of Object.entries(incoming)) {
    const holding = holdings.find(h => h.id === holdingId);
    if (!holding) continue;
    const existing = merged[holdingId] ?? [];
    merged[holdingId] = [...existing];
    for (const trade of brokerTrades) {
      if (holding.snapshotDate && holding.snapshotDate >= trade.date) continue;
      if (existing.some(t => t.id === trade.id ||
        (!t.historical && t.date === trade.date && t.type === trade.type &&
          Math.abs(t.shares - trade.shares) < 0.000001 &&
          Math.abs(t.amount - trade.amount) < (holding.currency === 'USD' ? 0.0001 : 1)))) continue;
      merged[holdingId].push(trade);
    }
    merged[holdingId].sort((a, b) => a.date.localeCompare(b.date));
  }
  return merged;
}