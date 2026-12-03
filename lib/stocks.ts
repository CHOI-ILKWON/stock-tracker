import { StockHolding } from './types';

export const STOCK_HOLDINGS: StockHolding[] = [
  {
    id: 'kodex200',
    symbol: '069500.KS',
    name: 'KODEX 200',
    shares: 19,
    avgPrice: 56981,
    totalCost: 1082630,
    indexSymbol: '^KS11',
  },
  {
    id: 'kodex200_2',
    symbol: '069500.KS',
    name: 'KODEX 200.2',
    shares: 116,
    avgPrice: 85155,
    totalCost: 9877980,
    indexSymbol: '^KS11',
  },
  {
    id: 'kosdaq150',
    symbol: '229200.KS',
    name: '코스닥 150',
    shares: 20,
    avgPrice: 15812,
    totalCost: 316230,
    indexSymbol: '^KQ11',
  },
  {
    id: 'tiger200',
    symbol: '102110.KS',
    name: 'TIGER 200',
    shares: 18,
    avgPrice: 56279,
    totalCost: 1013030,
    indexSymbol: '^KS11',
  },
  {
    id: 'samsung',
    symbol: '005930.KS',
    name: '삼성전자',
    shares: 8,
    avgPrice: 136100,
    totalCost: 1088800,
    indexSymbol: '^KS11',
  },
  {
    id: 'tiger_battery',
    symbol: '305540.KS',
    name: 'TIGER 2차전지',
    shares: 10,
    avgPrice: 20275,
    totalCost: 202750,
    indexSymbol: '^KQ11',
  },
];

export const INDEX_SYMBOLS = [
  { symbol: '^KS11', name: 'KOSPI' },
  { symbol: '^KQ11', name: 'KOSDAQ' },
  { symbol: '^GSPC', name: 'S&P 500' },
];

export const UNIQUE_STOCK_SYMBOLS = Array.from(new Set(STOCK_HOLDINGS.map((h) => h.symbol)));
