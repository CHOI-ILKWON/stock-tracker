import { StockHolding, Trade } from './types';

export function position(holding: StockHolding, trades: Trade[]) {
  const active = trades.filter(t => !t.historical);
  let shares = holding.snapshotDate || !active.length ? holding.shares : 0;
  let cost = holding.snapshotDate || !active.length ? holding.totalCost : 0;
  let reinvested = holding.reinvestedCost ?? 0;
  let reinvestedKrw = holding.currency === 'USD'
    ? reinvested * (holding.totalCost > 0 ? (holding.costKrw ?? 0) / holding.totalCost : 0)
    : reinvested;
  let costKrw = holding.costKrw;
  for (const trade of [...active].sort((a, b) => a.date.localeCompare(b.date))) {
    if (trade.type === 'buy') {
      shares += trade.shares;
      cost += trade.amount;
      if (costKrw != null) costKrw += trade.amount * (holding.currency === 'USD' ? trade.exchangeRate ?? 0 : 1);
      if (trade.funding === 'dividend') {
        reinvested += trade.amount;
        reinvestedKrw += trade.amount * (holding.currency === 'USD' ? trade.exchangeRate ?? 0 : 1);
      }
    } else {
      const ratio = shares > 0 ? Math.max(0, shares - trade.shares) / shares : 0;
      cost *= ratio;
      if (costKrw != null) costKrw *= ratio;
      reinvested *= ratio;
      reinvestedKrw *= ratio;
      shares = Math.max(0, shares - trade.shares);
    }
  }
  return { shares, totalCost: cost, costKrw, avgPrice: shares ? cost / shares : 0, reinvestedCost: reinvested, reinvestedCostKrw: reinvestedKrw };
}

export function money(value: number, currency = 'KRW') {
  return new Intl.NumberFormat('ko-KR', { style: 'currency', currency, maximumFractionDigits: currency === 'USD' ? 4 : 0 }).format(value);
}
