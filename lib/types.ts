export interface StockHolding {
  id: string;
  symbol: string;
  name: string;
  shares: number;
  avgPrice: number;
  totalCost: number;
  costKrw?: number;
  indexSymbol: '^KS11' | '^KQ11' | '^GSPC';
  market?: 'KR' | 'US';
  currency?: 'KRW' | 'USD';
  account?: string;
  snapshotDate?: string;
  snapshotPrice?: number;
  quoteIsSnapshot?: boolean;
  reinvestedCost?: number;
  reinvestedCostKrw?: number;
  fundingComplete?: boolean;
}

export interface QuoteResult {
  symbol: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  marketTime?: number | null;
}

export interface HistoricalClose {
  date: string;
  close: number;
}

export interface Technicals {
  ma20: number | null;
  ma60: number | null;
  rsi14: number | null;
  ma20Yesterday: number | null;
  recentCloses: number[];
}

export type BuySignal = '매수GO(추세)' | '매수GO(눌림목)' | '매수GO(급락)';
export type SellSignal = '매도준비' | 'SELL(고점-10%)' | 'SELL(단가-10%)' | 'SELL(60일선이탈)';

export interface ComputedStock extends StockHolding {
  currentPrice: number;
  change: number;
  changePercent: number;
  evalAmount: number;
  profit: number;
  profitRate: number;
  highPrice: number;
  fromHighPercent: number;
  technicals: Technicals;
  buySignals: BuySignal[];
  sellSignals: SellSignal[];
  annualDividend?: number;
  monthlyDividend?: number;
  payoutPerShare?: number;
  dividendPeriod?: string;
}

export interface IndexQuote {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
}

export interface Trade {
  id: string;
  type: 'buy' | 'sell';
  date: string; // YYYY-MM-DD
  price: number;
  shares: number;
  amount: number; // price * shares
  funding?: 'personal' | 'dividend';
  dividendSourceId?: string;
  historical?: boolean;
  exchangeRate?: number;
}
