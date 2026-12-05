import { StockHolding, Trade } from './types';
import { US_HOLDINGS } from './us-holdings';

const snapshotDate = '2026-12-05';

// The Shin balance screenshot already includes the Dec 2 SPY purchase.
// Keep older trades as an archive so they cannot increase the new snapshot twice.
export function applyShinHoldingsSnapshot(holdings: StockHolding[], trades: Record<string, Trade[]>) {
  if (localStorage.getItem('shinHoldingsSnapshot20261205')) return { holdings, trades };
  const broker = new Map(US_HOLDINGS.filter(h => h.id.startsWith('shin_')).map(h => [h.id, h]));
  const updatedHoldings = holdings.map(h => broker.has(h.id) ? { ...h, ...broker.get(h.id) } : h);
  const updatedTrades = Object.fromEntries(Object.entries(trades).map(([id, list]) => [id,
    id.startsWith('shin_') ? list.map(t => t.date <= snapshotDate ? { ...t, historical: true } : t) : list,
  ])) as Record<string, Trade[]>;
  const beforeHoldings = localStorage.getItem('stockHoldings');
  const beforeTrades = localStorage.getItem('stockTrades');
  try {
    localStorage.setItem('stockHoldings', JSON.stringify(updatedHoldings));
    localStorage.setItem('stockTrades', JSON.stringify(updatedTrades));
    localStorage.setItem('shinHoldingsSnapshot20261205', '1');
  } catch (error) {
    if (beforeHoldings == null) localStorage.removeItem('stockHoldings');
    else localStorage.setItem('stockHoldings', beforeHoldings);
    if (beforeTrades == null) localStorage.removeItem('stockTrades');
    else localStorage.setItem('stockTrades', beforeTrades);
    throw error;
  }
  return { holdings: updatedHoldings, trades: updatedTrades };
}

// The USD 10.68 is the broker's reconciled balance, not the sum of app entries.
// Archive old Shin cash entries, then show the two confirmed net dividends without
// applying them a second time to that balance.
export function applyShinCashSnapshot() {
  if (localStorage.getItem('shinCashSnapshot20261205')) return;
  const key = 'portfolioCashLedgerV1';
  const previous = localStorage.getItem(key);
  const saved = JSON.parse(previous ?? '{}');
  const confirmed = new Set(['2026-12-01:shin_hoow', '2026-12-03:shin_jepi']);
  const entries = (Array.isArray(saved.entries) ? saved.entries : [])
    .filter((e: { account?: string; date?: string; kind?: string; stockId?: string }) =>
      !(e.account === 'shin' && e.kind === 'dividend' && confirmed.has(`${e.date}:${e.stockId}`)))
    .map((e: { account?: string; date?: string }) =>
      e.account === 'shin' && e.date && e.date <= snapshotDate ? { ...e, historical: true } : e);
  const dividends = [
    { id: 'broker-shin-20261201-hoow', date: '2026-12-01', account: 'shin', kind: 'dividend', currency: 'USD', amount: 0.32, stockId: 'shin_hoow', historical: true, note: '지급 0.38 · 세금 0.06' },
    { id: 'broker-shin-20261203-jepi', date: '2026-12-03', account: 'shin', kind: 'dividend', currency: 'USD', amount: 7.70, stockId: 'shin_jepi', historical: true, note: '지급 9.06 · 세금 1.36' },
  ];
  for (const dividend of dividends) if (!entries.some((e: { id?: string }) => e.id === dividend.id)) entries.push(dividend);
  const next = { ...saved, opening: { ...saved.opening,
    shin: { ...saved.opening?.shin, USD: 10.68 } }, entries };
  localStorage.setItem(key, JSON.stringify(next));
  localStorage.setItem('shinCashSnapshot20261205', '1');
}
