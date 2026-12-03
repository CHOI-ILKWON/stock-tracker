import { NextResponse } from 'next/server';

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function fetchQuote(symbol: string) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d&includePrePost=false`;
  const res = await fetch(url, { headers: HEADERS, cache: 'no-store' });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status} for ${symbol}`);

  const data = await res.json();
  const meta = data.chart?.result?.[0]?.meta;
  if (!meta) throw new Error(`No chart data for ${symbol}`);

  const price: number | null = meta.regularMarketPrice ?? null;
  const prevClose: number | null = meta.chartPreviousClose ?? meta.previousClose ?? null;
  const change = price != null && prevClose != null ? price - prevClose : null;
  const changePercent =
    change != null && prevClose != null && prevClose !== 0
      ? (change / prevClose) * 100
      : null;

  return { symbol, price, change, changePercent, marketTime: meta.regularMarketTime ?? null };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get('symbols') ?? '';
  const symbols = symbolsParam.split(',').filter(Boolean);

  if (!symbols.length) {
    return NextResponse.json({ error: 'symbols required' }, { status: 400 });
  }

  const results = await Promise.allSettled(symbols.map(fetchQuote));

  const quotes = results.map((r, i) => {
    if (r.status === 'fulfilled') return r.value;
    console.error(`[quote] ${symbols[i]}:`, r.reason?.message ?? r.reason);
    return { symbol: symbols[i], price: null, change: null, changePercent: null };
  });

  return NextResponse.json(quotes);
}
