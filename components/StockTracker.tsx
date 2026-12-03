'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { STOCK_HOLDINGS, INDEX_SYMBOLS } from '@/lib/stocks';
import { calculateTechnicals, calculateBuySignals, calculateSellSignals } from '@/lib/calculations';
import {
  ComputedStock,
  IndexQuote,
  QuoteResult,
  HistoricalClose,
  Technicals,
  Trade,
  StockHolding,
} from '@/lib/types';
import { US_HOLDINGS, mergeUSHoldings } from '@/lib/us-holdings';
import { position } from '@/lib/portfolio';
import importedTrades from '@/lib/imported-trades.json';
import OverviewTab from './OverviewTab';
import StockTab from './StockTab';
import AddStockModal from './AddStockModal';
import CashLedger, { CashEntry, CashSummary } from './CashLedger';
import DividendReinvestment from './DividendReinvestment';

const EMPTY_TECH: Technicals = {
  ma20: null, ma60: null, rsi14: null, ma20Yesterday: null, recentCloses: [],
};

export default function StockTracker() {
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Dynamic holdings — loaded from localStorage, defaults to hardcoded STOCK_HOLDINGS
  const [holdings, setHoldings] = useState<StockHolding[]>([...STOCK_HOLDINGS, ...US_HOLDINGS]);
  const [dividends, setDividends] = useState<Record<string, { annualPerShare: number; monthlyPerShare: number; payoutPerShare: number | null; period: string }>>({});
  const [priceData, setPriceData] = useState<Record<string, QuoteResult>>({ 'KRW=X': { symbol: 'KRW=X', price: 6199841 / (1264.1239 + 89.4 + 3300.0073 + 8.6624 + 13.0524), change: null, changePercent: null } });
  const [technicalsData, setTechnicalsData] = useState<Record<string, Technicals>>({});
  const [highPrices, setHighPrices] = useState<Record<string, number>>({});
  const [trades, setTrades] = useState<Record<string, Trade[]>>({});
  const [cashSummary, setCashSummary] = useState<CashSummary | null>(null);
  const [cashEntries, setCashEntries] = useState<CashEntry[]>([]);
  const [personalBasis, setPersonalBasis] = useState<Record<string, number | null>>({ mini: null, shin: null });
  useEffect(() => {
    try { setPersonalBasis({ mini: null, shin: null, ...JSON.parse(localStorage.getItem('usPersonalBasisV1') ?? '{}') }); } catch {}
  }, []);
  const updatePersonalBasis = useCallback((account: string, amount: number | null) => {
    setPersonalBasis(previous => {
      const next = { ...previous, [account]: amount };
      localStorage.setItem('usPersonalBasisV1', JSON.stringify(next));
      return next;
    });
  }, []);

  // Refs for stale-closure-safe access inside fetchData
  const highPricesRef = useRef<Record<string, number>>({});
  const holdingsRef = useRef<StockHolding[]>([...STOCK_HOLDINGS, ...US_HOLDINGS]);
  useEffect(() => { holdingsRef.current = holdings; }, [holdings]);

  // Convert existing positions once, retaining transaction history as an archive.
  useEffect(() => {
    try {
      const stored = localStorage.getItem('stockHoldings');
      let saved: StockHolding[] = stored ? JSON.parse(stored) : STOCK_HOLDINGS;
      const savedTrades: Record<string, Trade[]> = JSON.parse(localStorage.getItem('stockTrades') ?? '{}');
      let ledger: Record<string, Trade[]> = { ...importedTrades as Record<string, Trade[]>, ...savedTrades };
      if (!localStorage.getItem('portfolioSnapshotV1')) {
        saved = saved.map(h => ({ ...h, ...position(h, savedTrades[h.id] ?? []), snapshotDate: '2026-12-03' }));
        saved = mergeUSHoldings(saved);
        ledger = Object.fromEntries(Object.entries(ledger).map(([id, entries]) => [id, entries.map(t => ({ ...t, historical: true }))]));
        localStorage.setItem('stockHoldings', JSON.stringify(saved));
        localStorage.setItem('stockTrades', JSON.stringify(ledger));
        localStorage.setItem('portfolioSnapshotV1', '1');
      }
      setHoldings(saved);
      holdingsRef.current = saved;
      setTrades(ledger);
      const highs = JSON.parse(localStorage.getItem('stockHighPrices') ?? '{}');
      highPricesRef.current = highs;
      setHighPrices(highs);
    } catch {
      alert('저장된 잔고를 읽거나 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.');
    }
  }, []);

  // Unique symbols derived from current holdings — used as fetchData dependency
  const uniqueSymbols = useMemo(
    () => Array.from(new Set(holdings.map((h) => h.symbol))),
    [holdings]
  );

  const fetchData = useCallback(async () => {
    if (uniqueSymbols.length === 0) return;
    setLoading(true);
    try {
      const allSymbols = [...uniqueSymbols, ...INDEX_SYMBOLS.map((i) => i.symbol), 'KRW=X'];
      const quotesPromise = fetch(`/api/quote?symbols=${allSymbols.join(',')}`)
        .then((r) => r.json() as Promise<QuoteResult[]>);
      const historyPromises = uniqueSymbols.map((s) =>
        fetch(`/api/history?symbol=${s}`)
          .then((r) => r.json() as Promise<HistoricalClose[]>)
          .then((data) => ({ symbol: s, data: Array.isArray(data) ? data : [] }))
          .catch(() => ({ symbol: s, data: [] as HistoricalClose[] }))
      );

      const [quotesData, historyResults] = await Promise.all([
        quotesPromise,
        Promise.all(historyPromises),
      ]);

      const newPriceData: Record<string, QuoteResult> = {};
      if (Array.isArray(quotesData)) {
        quotesData.forEach((q) => { newPriceData[q.symbol] = q; });
      }
      setPriceData(prev => ({ ...newPriceData, 'KRW=X': newPriceData['KRW=X']?.price ? newPriceData['KRW=X'] : prev['KRW=X'] }));
      const dividendResults = await Promise.all(uniqueSymbols.map(async symbol => {
        try { const response = await fetch(`/api/dividends?symbol=${encodeURIComponent(symbol)}`); return { symbol, value: response.ok ? await response.json() : null }; } catch { return { symbol, value: null }; }
      }));
      setDividends(Object.fromEntries(dividendResults.filter(r => r.value).map(r => [r.symbol, r.value])));

      const newTech: Record<string, Technicals> = {};
      historyResults.forEach(({ symbol, data }) => {
        newTech[symbol] = calculateTechnicals(data);
      });
      setTechnicalsData(newTech);

      // Update high prices using ref (avoids stale closure)
      const newHigh = { ...highPricesRef.current };
      holdingsRef.current.forEach((h) => {
        const raw = newPriceData[h.symbol]?.price;
        const rate = h.market === 'US' && h.currency === 'KRW' ? newPriceData['KRW=X']?.price : 1;
        const p = raw != null && rate ? raw * rate : null;
        if (p != null && p > (newHigh[h.id] ?? 0)) newHigh[h.id] = p;
      });
      highPricesRef.current = newHigh;
      setHighPrices({ ...newHigh });
      try { localStorage.setItem('stockHighPrices', JSON.stringify(newHigh)); } catch {}

      setLastUpdated(new Date());
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [uniqueSymbols]); // re-runs only when the set of symbols changes

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Holdings management ──────────────────────────────────────────
  const addHolding = useCallback((holding: StockHolding) => {
    setHoldings((prev) => {
      const updated = [...prev, holding];
      try { localStorage.setItem('stockHoldings', JSON.stringify(updated)); } catch {}
      return updated;
    });
    // Navigate to the new tab (will be appended at end)
    setActiveTab((prev) => prev); // tab index resolves after state update; auto-fetch handles data
  }, []);

  const deleteHolding = useCallback((holdingId: string) => {
    // 1. Remove from holdings + adjust active tab atomically
    setHoldings((prev) => {
      const idx = prev.findIndex((h) => h.id === holdingId);
      const updated = prev.filter((h) => h.id !== holdingId);
      try { localStorage.setItem('stockHoldings', JSON.stringify(updated)); } catch {}
      setActiveTab((cur) => {
        if (cur === idx + 1) return 0;       // deleted current tab → overview
        if (cur > idx + 1) return cur - 1;   // tab after deleted → shift
        return cur;
      });
      return updated;
    });
    // 2. Remove trades
    setTrades((prev) => {
      const updated = { ...prev };
      delete updated[holdingId];
      try { localStorage.setItem('stockTrades', JSON.stringify(updated)); } catch {}
      return updated;
    });
    // 3. Remove high price
    setHighPrices((prev) => {
      const updated = { ...prev };
      delete updated[holdingId];
      delete highPricesRef.current[holdingId];
      try { localStorage.setItem('stockHighPrices', JSON.stringify(updated)); } catch {}
      return updated;
    });
  }, []);

  // ── Trade management ─────────────────────────────────────────────
  const addTrade = useCallback((stockId: string, trade: Omit<Trade, 'id'>) => {
    const holding = holdingsRef.current.find(h => h.id === stockId);
    if (!holding) return;
    if (holding.currency === 'USD' && !priceData['KRW=X']?.price) { alert('거래 원화 환산에 필요한 환율을 먼저 조회해 주세요.'); return; }
    const entries = [...(trades[stockId] ?? []).filter(t => !t.historical), trade].sort((a,b) => a.date.localeCompare(b.date));
    let available = holding.snapshotDate ? holding.shares : 0;
    for (const entry of entries) {
      available += entry.type === 'buy' ? entry.shares : -entry.shares;
      if (available < -0.00000001) { alert('해당 날짜의 보유수량보다 많이 매도할 수 없습니다.'); return; }
    }
    const newTrade: Trade = {
      ...trade,
      exchangeRate: holding.currency === 'USD' ? priceData['KRW=X']?.price ?? undefined : 1,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    setTrades((prev) => {
      const updated = {
        ...prev,
        [stockId]: [...(prev[stockId] ?? []), newTrade].sort((a, b) =>
          a.date.localeCompare(b.date)
        ),
      };
      try { localStorage.setItem('stockTrades', JSON.stringify(updated)); } catch {}
      return updated;
    });
  }, [trades, priceData]);

  const deleteTrade = useCallback((stockId: string, tradeId: string) => {
    const holding = holdingsRef.current.find(h => h.id === stockId);
    if (!holding) return;
    let available = holding.snapshotDate ? holding.shares : 0;
    for (const entry of [...(trades[stockId] ?? [])].filter(t => !t.historical && t.id !== tradeId).sort((a,b) => a.date.localeCompare(b.date))) {
      available += entry.type === 'buy' ? entry.shares : -entry.shares;
      if (available < -0.00000001) { alert('이 매수를 삭제하면 이후 매도수량이 잔고를 초과합니다. 이후 매도를 먼저 수정해 주세요.'); return; }
    }

    setTrades((prev) => {
      const updated = {
        ...prev,
        [stockId]: (prev[stockId] ?? []).filter((t) => t.id !== tradeId),
      };
      try { localStorage.setItem('stockTrades', JSON.stringify(updated)); } catch {}
      return updated;
    });
  }, [trades]);

  const addDividendReinvestment = useCallback((input: {
    account: 'mini' | 'shin'; date: string; sourceId: string; targetId: string;
    dividendUsd: number; shares: number; purchaseKrw: number; remainder: number;
  }): string | null => {
    const target = holdingsRef.current.find(h => h.id === input.targetId);
    const source = holdingsRef.current.find(h => h.id === input.sourceId);
    const matches = (h: StockHolding) => h.market === 'US' &&
      (h.id.startsWith(input.account + '_') || h.account === (input.account === 'mini' ? '미니스탁' : '신한투자'));
    if (!target || !source || !matches(target) || !matches(source) ||
      target.currency !== (input.account === 'mini' ? 'KRW' : 'USD')) return '계좌와 종목을 다시 확인해 주세요.';
    const usedUsd = input.account === 'shin' ? input.dividendUsd - input.remainder : input.dividendUsd;
    if (![input.dividendUsd, input.shares, input.purchaseKrw, input.remainder].every(Number.isFinite) ||
      input.dividendUsd <= 0 || input.shares <= 0 || input.purchaseKrw <= 0 || input.remainder < 0 ||
      (input.account === 'shin' && usedUsd <= 0)) return '배당금, 매수 금액, 주수와 잔액을 확인해 주세요.';
    const amount = input.account === 'mini' ? input.purchaseKrw : usedUsd;
    const exchangeRate = input.purchaseKrw / usedUsd;
    const id = crypto.randomUUID();
    const dividend: CashEntry = { id, date: input.date, account: input.account,
      kind: 'dividend', currency: 'USD', amount: input.dividendUsd, stockId: input.sourceId,
      purchaseKrw: input.purchaseKrw, remainder: input.remainder, targetId: input.targetId };
    const conversion: CashEntry[] = input.account === 'mini' ? [{
      id: crypto.randomUUID(), date: input.date, account: 'mini', kind: 'exchange',
      currency: 'USD', amount: input.dividendUsd,
      received: input.purchaseKrw + input.remainder, sourceDividendId: id,
    }] : [];
    const newTrade: Trade = { id: crypto.randomUUID(), type: 'buy', date: input.date,
      shares: input.shares, amount, price: amount / input.shares, funding: 'dividend',
      dividendSourceId: id, exchangeRate };
    try {
      const saved = JSON.parse(localStorage.getItem('portfolioCashLedgerV1') ?? '{}');
      const savedTrades: Record<string, Trade[]> = JSON.parse(localStorage.getItem('stockTrades') ?? '{}');
      const nextCash = { ...saved, entries: [...(saved.entries ?? []), dividend, ...conversion] };
      const nextTrades = { ...savedTrades, [input.targetId]: [...(savedTrades[input.targetId] ?? []), newTrade]
        .sort((a, b) => a.date.localeCompare(b.date)) };
      const beforeCash = localStorage.getItem('portfolioCashLedgerV1');
      localStorage.setItem('portfolioCashLedgerV1', JSON.stringify(nextCash));
      try { localStorage.setItem('stockTrades', JSON.stringify(nextTrades)); }
      catch (error) { if (beforeCash == null) localStorage.removeItem('portfolioCashLedgerV1');
        else localStorage.setItem('portfolioCashLedgerV1', beforeCash); throw error; }
      setTrades(nextTrades);
      setCashEntries(nextCash.entries);
      window.dispatchEvent(new Event('portfolioCashLedgerChanged'));
      return null;
    } catch { return '저장하지 못했습니다. 다시 시도해 주세요.'; }
  }, []);

  // ── Derived data ─────────────────────────────────────────────────
  const indices = useMemo<IndexQuote[]>(() => {
    return INDEX_SYMBOLS.map((idx) => {
      const q = priceData[idx.symbol];
      return {
        symbol: idx.symbol,
        name: idx.name,
        price: q?.price ?? 0,
        changePercent: q?.changePercent ?? 0,
      };
    });
  }, [priceData]);

  const computedStocks = useMemo<(ComputedStock | null)[]>(() => {
    return holdings.map((holding) => {
      const raw = priceData[holding.symbol];
      const factor = holding.market === 'US' && holding.currency === 'KRW' ? priceData['KRW=X']?.price : 1;
      const live = raw?.price != null && !!factor;
      if (!live && holding.snapshotPrice == null) return null;
      const q = { price: live ? raw!.price! * factor! : holding.snapshotPrice!, change: live ? (raw?.change ?? 0) * factor! : 0, changePercent: live ? raw?.changePercent ?? 0 : 0 };
      const scale = factor ?? 1;

      const baseTech = technicalsData[holding.symbol] ?? EMPTY_TECH;
      const tech = { ...baseTech, ma20: baseTech.ma20 == null ? null : baseTech.ma20 * scale, ma60: baseTech.ma60 == null ? null : baseTech.ma60 * scale, ma20Yesterday: baseTech.ma20Yesterday == null ? null : baseTech.ma20Yesterday * scale, recentCloses: baseTech.recentCloses.map(p => p * scale) };
      const indexQ = priceData[holding.indexSymbol];
      const indexChangePercent = indexQ?.changePercent ?? 0;
      const highPrice = highPrices[holding.id] ?? q.price;
      const fromHighPercent = ((q.price - highPrice) / highPrice) * 100;

      // Derive position from trade history if available; else use hardcoded defaults
      const holdingTrades = trades[holding.id] ?? [];
      const { shares, avgPrice, totalCost, costKrw, reinvestedCost, reinvestedCostKrw } = position(holding, holdingTrades);

      const evalAmount = q.price * shares;
      const profit = evalAmount - totalCost;
      const profitRate = totalCost > 0 ? (profit / totalCost) * 100 : 0;

      return {
        ...holding,
        shares,
        avgPrice,
        totalCost,
        reinvestedCost,
        reinvestedCostKrw,
        costKrw,
        quoteIsSnapshot: !live,
        annualDividend: dividends[holding.symbol]?.annualPerShare == null ? undefined : dividends[holding.symbol].annualPerShare * shares * scale,
        monthlyDividend: dividends[holding.symbol]?.monthlyPerShare == null ? undefined : dividends[holding.symbol].monthlyPerShare * shares * scale,
        payoutPerShare: dividends[holding.symbol]?.payoutPerShare == null ? undefined : dividends[holding.symbol].payoutPerShare! * scale,
        dividendPeriod: dividends[holding.symbol]?.period,
        currentPrice: q.price,
        change: q.change ?? 0,
        changePercent: q.changePercent ?? 0,
        evalAmount,
        profit,
        profitRate,
        highPrice,
        fromHighPercent,
        technicals: tech,
        buySignals: !live ? [] : calculateBuySignals(q.price, q.changePercent ?? 0, tech, fromHighPercent),
        sellSignals: !live ? [] : calculateSellSignals(
          q.price, avgPrice, q.changePercent ?? 0, indexChangePercent, tech, fromHighPercent
        ),
      };
    });
  }, [priceData, technicalsData, highPrices, trades, holdings, dividends]);

  const tabs = ['종합', ...holdings.map((h) => h.name)];

  return (
    <div className="max-w-3xl mx-auto px-4 py-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-bold text-gray-900">주식 트래커</h1>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-xs text-gray-400">
              {lastUpdated.toLocaleTimeString('ko-KR', {
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              기준
            </span>
          )}
          <button
            onClick={fetchData}
            disabled={loading}
            className="px-3 py-1.5 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-700 disabled:opacity-50 transition-colors font-medium"
          >
            {loading ? '로딩 중' : '갱신'}
          </button>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1.5 overflow-x-auto mb-4 pb-0.5">
        {tabs.map((tab, i) => (
          <button
            key={i}
            onClick={() => setActiveTab(i)}
            className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors shrink-0 ${
              activeTab === i
                ? 'bg-gray-900 text-white font-medium'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 0 ? (
        <div className="space-y-4"><OverviewTab
          fx={priceData['KRW=X']}
          stocks={computedStocks}
          openingHoldings={holdings}
          cashSummary={cashSummary}
          personalBasis={personalBasis}
          onPersonalBasisChange={updatePersonalBasis}
          trades={trades}
          indices={indices}
          loading={loading}
          onAddStock={() => setShowAddModal(true)}
        /><DividendReinvestment holdings={holdings} entries={cashEntries} trades={trades} onSave={addDividendReinvestment} /><CashLedger holdings={holdings} trades={trades} fx={priceData['KRW=X']?.price ?? undefined} onSummaryChange={setCashSummary} onEntriesChange={setCashEntries} /></div>
      ) : (
        <StockTab key={holdings[activeTab - 1]?.id}
          stock={computedStocks[activeTab - 1]}
          index={
            indices.find(
              (idx) => idx.symbol === holdings[activeTab - 1]?.indexSymbol
            ) ?? null
          }
          loading={loading}
          trades={trades[holdings[activeTab - 1]?.id ?? ''] ?? []}
          dividendsReceived={cashEntries.filter(e => e.kind === 'dividend' && e.stockId === holdings[activeTab - 1]?.id)}
          dividendSources={cashEntries.filter(e => e.kind === 'dividend' && (e.account === (holdings[activeTab - 1]?.id.startsWith('mini_') || holdings[activeTab - 1]?.account === '미니스탁' ? 'mini' : 'shin'))).map(e => ({
            id: e.id, date: e.date, label: `${e.date} ${holdings.find(h => h.id === e.stockId)?.name ?? '종목 미지정'} ${e.amount} ${e.currency}${cashEntries.some(x => x.kind === 'exchange' && x.sourceDividendId === e.id) ? ' · 환전 기록 있음' : ''}`
          }))}
          onAddTrade={(trade) => addTrade(holdings[activeTab - 1].id, trade)}
          onDeleteTrade={(tradeId) => deleteTrade(holdings[activeTab - 1].id, tradeId)}
          onDeleteStock={() => deleteHolding(holdings[activeTab - 1].id)}
        />
      )}

      {/* Add stock modal */}
      {showAddModal && (
        <AddStockModal
          onSubmit={(holding) => {
            addHolding(holding);
            setShowAddModal(false);
            // Navigate to the new tab
            setActiveTab(holdings.length + 1);
          }}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  );
}
