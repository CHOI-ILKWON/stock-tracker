import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const symbol = new URL(request.url).searchParams.get('symbol');
  if (!symbol || !/^[A-Za-z0-9.^=-]{1,25}$/.test(symbol)) return NextResponse.json({ error: 'Invalid symbol' }, { status: 400 });
  try {
    const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1y&interval=1mo&events=div`, { headers: { 'User-Agent': 'Mozilla/5.0' }, next: { revalidate: 3600 } });
    if (!response.ok) throw new Error('Dividend service unavailable');
    const result = (await response.json()).chart?.result?.[0];
    if (!result) throw new Error('No dividend data');
    const events = (Object.values(result.events?.dividends ?? {}) as { amount: number; date: number }[])
      .filter(e => Number.isFinite(e.amount) && e.amount > 0 && Number.isFinite(e.date))
      .sort((a, b) => a.date - b.date);
    const annualPerShare = events.reduce((s, e) => s + e.amount, 0);
    const intervals = events.slice(1).map((e, i) => (e.date - events[i].date) / 86400).sort((a, b) => a - b);
    const median = intervals.length ? intervals[Math.floor(intervals.length / 2)] : null;
    const period = median == null ? '최근 지급'
      : median <= 10 ? '주'
      : median <= 45 ? '월'
      : median <= 120 ? '분기'
      : median <= 240 ? '반기' : '연';
    return NextResponse.json({
      annualPerShare, monthlyPerShare: annualPerShare / 12,
      payoutPerShare: events.at(-1)?.amount ?? null, period,
      basis: 'trailing-12-month-average', fetchedAt: new Date().toISOString()
    });
  } catch {
    return NextResponse.json({ error: '배당 자료를 가져오지 못했습니다.' }, { status: 502 });
  }
}
