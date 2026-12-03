import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const symbol = new URL(request.url).searchParams.get('symbol');
  if (!symbol || !/^[A-Za-z0-9.^=-]{1,25}$/.test(symbol)) return NextResponse.json({ error: 'Invalid symbol' }, { status: 400 });
  try {
    const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1y&interval=1mo&events=div`, { headers: { 'User-Agent': 'Mozilla/5.0' }, next: { revalidate: 3600 } });
    if (!response.ok) throw new Error('Dividend service unavailable');
    const result = (await response.json()).chart?.result?.[0];
    if (!result) throw new Error('No dividend data');
    const events = Object.values(result.events?.dividends ?? {}) as { amount: number; date: number }[];
    const annualPerShare = events.reduce((s, e) => s + e.amount, 0);
    return NextResponse.json({ annualPerShare, monthlyPerShare: annualPerShare / 12, basis: 'trailing-12-month-average', fetchedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: '배당 자료를 가져오지 못했습니다.' }, { status: 502 });
  }
}
