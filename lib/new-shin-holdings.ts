import { StockHolding } from './types';

// Distinct general account shown as 270-79; the existing shin_ holdings are
// the CMA account shown as 270-24. USD cost is taken directly from the broker.
export const SHIN_GENERAL_HOLDINGS: StockHolding[] = [
  { id: 'shinmain_spy', symbol: 'SPY', name: 'SPY(신한 종합)', shares: 3.39853, totalCost: 2075.8836, avgPrice: 610.8181, snapshotPrice: 715.42 },
  { id: 'shinmain_o', symbol: 'O', name: '리얼티인컴(신한 종합)', shares: 45.70056, totalCost: 2707.5982, avgPrice: 59.2465, snapshotPrice: 58.72 },
  { id: 'shinmain_brkb', symbol: 'BRK-B', name: '버크셔 B(신한 종합)', shares: 0.01626, totalCost: 8.1044, avgPrice: 498.4317, snapshotPrice: 567.75 },
].map(h => ({ ...h, currency: 'USD', market: 'US', account: '신한 종합', indexSymbol: '^GSPC', snapshotDate: '2026-12-18' })) as StockHolding[];