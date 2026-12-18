import { StockHolding } from './types';
import { SHIN_GENERAL_HOLDINGS } from './new-shin-holdings';

// Broker balances on 2026-12-03. Historical purchases are already included.
export const US_HOLDINGS: StockHolding[] = [
  { id: 'mini_o', symbol: 'O', name: '리얼티 인컴(미니)', shares: 159.067158, totalCost: 13628715, avgPrice: 85679, reinvestedCost: 100181, currency: 'KRW', account: '미니' },
  { id: 'mini_jepi', symbol: 'JEPI', name: 'JEPI(미니)', shares: 26.684847, totalCost: 2013425, avgPrice: 2013425 / 26.684847, reinvestedCost: 236332, currency: 'KRW', account: '미니' },
  { id: 'mini_aapl', symbol: 'AAPL', name: '애플(미니)', shares: 2.313827, totalCost: 720276, avgPrice: 311292, reinvestedCost: 50112, currency: 'KRW', account: '미니' },
  { id: 'mini_spy', symbol: 'SPY', name: 'SPY(미니)', shares: .762966, totalCost: 702700, avgPrice: 921011, reinvestedCost: 126237, currency: 'KRW', account: '미니' },
  { id: 'mini_brkb', symbol: 'BRK-B', name: '버크셔 B(미니)', shares: .015034, totalCost: 10997, avgPrice: 731475, currency: 'KRW', account: '미니' },
  { id: 'shin_jepi', symbol: 'JEPI', name: 'JEPI(신투)', shares: 22.27751, totalCost: 1230.3935, avgPrice: 55.2303, reinvestedCost: 82.6086, currency: 'USD', account: '신투' },
  { id: 'shin_hoow', symbol: 'HOOW', name: 'HOOW(신투)', shares: 6, totalCost: 141.5214, avgPrice: 23.5869, reinvestedCost: 141.5214, currency: 'USD', account: '신투', fundingComplete: true },
  { id: 'shin_spy', symbol: 'SPY', name: 'SPY(신투)', shares: 4.46635, totalCost: 2695.921, avgPrice: 603.6072, reinvestedCost: 43.4182, currency: 'USD', account: '신투' },
  { id: 'shin_brkb', symbol: 'BRK-B', name: '버크셔 B(신투)', shares: .01504, totalCost: 7.5149, avgPrice: 499.6609, currency: 'USD', account: '신투' },
  { id: 'shin_nvda', symbol: 'NVDA', name: '엔비디아(신투)', shares: .08603, totalCost: 16.6454, avgPrice: 193.4848, reinvestedCost: 4.1919, currency: 'USD', account: '신투' },
].map(h => ({ ...h, costKrw: h.account === '신투' ? h.totalCost * (5728056 / (1222.9203 + 141.5214 + 2695.921 + 7.5149 + 16.6454)) : h.totalCost, market: 'US', indexSymbol: '^GSPC', snapshotDate: '2026-12-05', snapshotPrice: ({ mini_o: 12660195 / 159.067158, mini_jepi: 2000829 / 26.684847, mini_aapl: 1057174 / 2.313827, mini_spy: 733816 / .762966, mini_brkb: 11557 / .015034, shin_jepi: 56.76, shin_hoow: 13.42, shin_spy: 728.08, shin_brkb: 581.95, shin_nvda: 138.81 } as Record<string, number>)[h.id] })) as StockHolding[];

export function mergeUSHoldings(existing: StockHolding[]) {
  const ids = new Set(existing.map(h => h.id));
  return [...existing, ...[...US_HOLDINGS, ...SHIN_GENERAL_HOLDINGS].filter(h => !ids.has(h.id))];
}