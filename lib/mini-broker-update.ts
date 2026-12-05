import { StockHolding, Trade } from './types';
import { US_HOLDINGS } from './us-holdings';

const snapshotDate = '2026-12-05';

export function applyMiniHoldingsSnapshot(holdings: StockHolding[], trades: Record<string, Trade[]>) {
  if (localStorage.getItem('miniHoldingsSnapshot20261205')) return { holdings, trades };
  const broker = new Map(US_HOLDINGS.filter(h => h.id.startsWith('mini_')).map(h => [h.id, h]));
  const updatedHoldings = holdings.map(h => broker.has(h.id) ? { ...h, ...broker.get(h.id) } : h);
  const updatedTrades = Object.fromEntries(Object.entries(trades).map(([id, list]) => [id,
    id.startsWith('mini_') ? list.map(t => t.date <= snapshotDate ? { ...t, historical: true } : t) : list,
  ])) as Record<string, Trade[]>;
  // The broker's Dec 5 position includes this Dec 3 order. Retain the order
  // for reference, but do not add its shares or debit its pending settlement twice.
  const jepiTrades = updatedTrades.mini_jepi ?? [];
  if (!jepiTrades.some(t => t.date === '2026-12-03' && t.type === 'buy' && Math.abs(t.shares - 0.158919) < 0.000001)) {
    updatedTrades.mini_jepi = [...jepiTrades, {
      id: 'broker-mini-20261203-jepi', type: 'buy', date: '2026-12-03',
      shares: 0.158919, price: 75508, amount: 12028,
      historical: true, exchangeRate: 1324.47,
    }];
  }
  const beforeHoldings = localStorage.getItem('stockHoldings');
  const beforeTrades = localStorage.getItem('stockTrades');
  try {
    localStorage.setItem('stockHoldings', JSON.stringify(updatedHoldings));
    localStorage.setItem('stockTrades', JSON.stringify(updatedTrades));
    localStorage.setItem('miniHoldingsSnapshot20261205', '1');
  } catch (error) {
    if (beforeHoldings == null) localStorage.removeItem('stockHoldings');
    else localStorage.setItem('stockHoldings', beforeHoldings);
    if (beforeTrades == null) localStorage.removeItem('stockTrades');
    else localStorage.setItem('stockTrades', beforeTrades);
    throw error;
  }
  return { holdings: updatedHoldings, trades: updatedTrades };
}

export function applyMiniCashSnapshot() {
  if (localStorage.getItem('miniCashSnapshot20261205')) return;
  const key = 'portfolioCashLedgerV1';
  const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
  const confirmed = new Set(['2026-11-16:mini_aapl', '2026-12-03:mini_jepi']);
  const entries = (Array.isArray(saved.entries) ? saved.entries : [])
    .filter((e: { account?: string; date?: string; kind?: string; stockId?: string }) =>
      !(e.account === 'mini' && e.kind === 'dividend' && confirmed.has(`${e.date}:${e.stockId}`)))
    .map((e: { account?: string; date?: string }) =>
      e.account === 'mini' && e.date && e.date <= snapshotDate ? { ...e, historical: true } : e);
  const confirmedEntries = [
    { id: 'broker-mini-20261116-aapl', date: '2026-11-16', account: 'mini', kind: 'dividend', currency: 'USD', amount: 0.52, stockId: 'mini_aapl', historical: true },
    { id: 'broker-mini-20261202-exchange', date: '2026-12-02', account: 'mini', kind: 'exchange', currency: 'USD', amount: 37.23, received: 49343, historical: true },
    { id: 'broker-mini-20261203-jepi', date: '2026-12-03', account: 'mini', kind: 'dividend', currency: 'USD', amount: 9.04, stockId: 'mini_jepi', historical: true },
    { id: 'broker-mini-20261203-exchange', date: '2026-12-03', account: 'mini', kind: 'exchange', currency: 'USD', amount: 9.04, received: 11924, sourceDividendId: 'broker-mini-20261203-jepi', historical: true },
  ];
  for (const entry of confirmedEntries) if (!entries.some((e: { id?: string }) => e.id === entry.id)) entries.push(entry);
  const next = { ...saved, opening: { ...saved.opening,
    mini: { ...saved.opening?.mini, USD: 0, KRW: 74 } }, entries };
  localStorage.setItem(key, JSON.stringify(next));
  localStorage.setItem('miniCashSnapshot20261205', '1');
}
