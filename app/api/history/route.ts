import { NextResponse } from 'next/server';

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');

  if (!symbol) {
    return NextResponse.json({ error: 'symbol required' }, { status: 400 });
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=6mo&includeAdjustedClose=true`;
    const res = await fetch(url, { headers: HEADERS, cache: 'no-store' });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.error(`[history] ${symbol}: HTTP ${res.status}`, text.slice(0, 200));
      return NextResponse.json({ error: `Yahoo HTTP ${res.status}` }, { status: 502 });
    }

    const data = await res.json();
    const result = data.chart?.result?.[0];

    if (!result) {
      console.error(`[history] ${symbol}: no result`, JSON.stringify(data).slice(0, 200));
      return NextResponse.json({ error: 'No data from Yahoo' }, { status: 502 });
    }

    const timestamps: number[] = result.timestamp ?? [];
    // prefer adjusted close, fall back to regular close
    const adjCloses: (number | null)[] =
      result.indicators?.adjclose?.[0]?.adjclose ?? [];
    const rawCloses: (number | null)[] =
      result.indicators?.quote?.[0]?.close ?? [];

    const closes = timestamps
      .map((ts, i) => ({
        date: new Date(ts * 1000).toISOString().split('T')[0],
        close: adjCloses[i] ?? rawCloses[i] ?? null,
      }))
      .filter((d): d is { date: string; close: number } => d.close != null);

    return NextResponse.json(closes);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[history] ${symbol}:`, msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
