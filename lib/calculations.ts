import { Technicals, HistoricalClose, BuySignal, SellSignal } from './types';

export function calculateMA(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  return slice.reduce((sum, v) => sum + v, 0) / period;
}

export function calculateRSI(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;

  const changes: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    changes.push(closes[i] - closes[i - 1]);
  }

  // Wilder's smoothed RSI
  const initial = changes.slice(0, period);
  let avgGain = initial.filter((c) => c > 0).reduce((a, b) => a + b, 0) / period;
  let avgLoss = initial.filter((c) => c < 0).map((c) => Math.abs(c)).reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < changes.length; i++) {
    const gain = Math.max(0, changes[i]);
    const loss = Math.max(0, -changes[i]);
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

export function calculateTechnicals(history: HistoricalClose[]): Technicals {
  if (!history || history.length < 2) {
    return { ma20: null, ma60: null, rsi14: null, ma20Yesterday: null, recentCloses: [] };
  }
  const closes = history.map((d) => d.close);
  const ma20 = calculateMA(closes, 20);
  const ma60 = calculateMA(closes, 60);
  const rsi14 = calculateRSI(closes, 14);
  const ma20Yesterday = closes.length > 20 ? calculateMA(closes.slice(0, -1), 20) : null;
  const recentCloses = closes.slice(-5);
  return { ma20, ma60, rsi14, ma20Yesterday, recentCloses };
}

export function calculateBuySignals(
  currentPrice: number,
  changePercent: number,
  tech: Technicals,
  fromHighPercent: number
): BuySignal[] {
  const signals: BuySignal[] = [];
  const { ma20, ma60, rsi14, ma20Yesterday, recentCloses } = tech;

  // 추세: 60MA 위, 20MA 위, 20MA 상승, 전일 대비 상승
  if (
    ma60 != null && ma20 != null && ma20Yesterday != null &&
    currentPrice > ma60 &&
    currentPrice > ma20 &&
    ma20 > ma20Yesterday &&
    changePercent > 0
  ) {
    signals.push('매수GO(추세)');
  }

  // 눌림목: 60MA 위, 20MA 위, 고점대비 -4% 이하, RSI > 50
  if (
    ma60 != null && ma20 != null && rsi14 != null &&
    currentPrice > ma60 &&
    currentPrice > ma20 &&
    fromHighPercent <= -4 &&
    rsi14 > 50
  ) {
    signals.push('매수GO(눌림목)');
  }

  // 급락: 3일 연속 하락, 등락률 -5% 이하
  if (recentCloses.length >= 3) {
    const last = recentCloses.slice(-3);
    if (last[1] < last[0] && last[2] < last[1] && changePercent <= -5) {
      signals.push('매수GO(급락)');
    }
  }

  return signals;
}

export function calculateSellSignals(
  currentPrice: number,
  avgPrice: number,
  changePercent: number,
  indexChangePercent: number,
  tech: Technicals,
  fromHighPercent: number
): SellSignal[] {
  const signals: SellSignal[] = [];
  const { ma60 } = tech;
  const relative = changePercent - indexChangePercent;

  // 매도준비: 고점 -10% 이탈, 시장도 같이 하락 (종목-지수 > -2%p)
  if (fromHighPercent <= -10 && relative > -2) {
    signals.push('매도준비');
  }

  // SELL(고점-10%): 고점 -10% 이탈, 종목이 시장보다 더 하락 (종목-지수 < -2%p)
  if (fromHighPercent <= -10 && relative < -2) {
    signals.push('SELL(고점-10%)');
  }

  // SELL(단가-10%): 평균단가 대비 -10%
  if (currentPrice < avgPrice * 0.9) {
    signals.push('SELL(단가-10%)');
  }

  // SELL(60일선이탈): 현재가 < 60MA
  if (ma60 != null && currentPrice < ma60) {
    signals.push('SELL(60일선이탈)');
  }

  return signals;
}
