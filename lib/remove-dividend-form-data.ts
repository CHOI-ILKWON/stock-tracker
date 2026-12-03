import { Trade } from './types';

// Remove only records created by the retired combined dividend/reinvestment form.
// Their dividend entries carry targetId; standalone dividends and other trades stay intact.
export function removeDividendFormData() {
  const cashKey = 'portfolioCashLedgerV1';
  const tradesKey = 'stockTrades';
  const cashText = localStorage.getItem(cashKey);
  const tradesText = localStorage.getItem(tradesKey);
  if (!cashText) return;
  const cash = JSON.parse(cashText);
  if (!Array.isArray(cash.entries)) return;
  const ids = new Set<string>(cash.entries.filter((e: { targetId?: string; kind?: string }) =>
    e.kind === 'dividend' && e.targetId).map((e: { id: string }) => e.id));
  if (ids.size === 0) return;
  const nextCash = { ...cash, entries: cash.entries.filter((e: { id: string; sourceDividendId?: string }) =>
    !ids.has(e.id) && !ids.has(e.sourceDividendId ?? '')) };
  const savedTrades: Record<string, Trade[]> = JSON.parse(tradesText ?? '{}');
  const nextTrades = Object.fromEntries(Object.entries(savedTrades).map(([stockId, list]) =>
    [stockId, list.filter(t => !ids.has(t.dividendSourceId ?? ''))]));
  localStorage.setItem(tradesKey, JSON.stringify(nextTrades));
  try { localStorage.setItem(cashKey, JSON.stringify(nextCash)); }
  catch (error) {
    if (tradesText == null) localStorage.removeItem(tradesKey);
    else localStorage.setItem(tradesKey, tradesText);
    throw error;
  }
}
