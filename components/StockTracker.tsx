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
import OverviewTab from './OverviewTab';
import StockTab from './StockTab';
import AddStockModal from './AddStockModal';

const EMPTY_TECH: Technicals = {
  ma20: null, ma60: null, rsi14: null, ma20Yesterday: null, recentCloses: [],
};

export default function StockTracker() {
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Dynamic holdings — loaded from localStorage, defaults to hardcoded STOCK_HOLDINGS
  const [holdings, setHoldings] = useState<StockHolding[]>(STOCK_HOLDINGS);
  const [priceData, setPriceData] = useState<Record<string, QuoteResult>>({});
  const [technicalsData, setTechnicalsData] = useState<Record<string, Technicals>>({});
  const [highPrices, setHighPrices] = useState<Record<string, number>>({});
  const [trades, setTrades] = useState<Record<string, Trade[]>>({});

  // Refs for stale-closure-safe access inside fetchData
  const highPricesRef = useRef<Record<string, number>>({});
  const holdingsRef = useRef<StockHolding[]>(STOCK_HOLDINGS);
  useEffect(() => { holdingsRef.current = holdings; }, [holdings]);

  // Load all persisted data from localStorage once on mount
  useEffect(() => {
    try {
      const storedHoldings = localStorage.getItem('stockHoldings');
      if (storedHoldings) {
        const parsed: StockHolding[] = JSON.parse(storedHoldings);
        setHoldings(parsed);
        holdingsRef.current = parsed;
      }
      const storedHigh = localStorage.getItem('stockHighPrices');
      if (storedHigh) {
        const p = JSON.parse(storedHigh);
        highPricesRef.current = p;
        setHighPrices(p);
      }
      const storedTrades = localStorage.getItem('stockTrades');
      if (storedTrades) setTrades(JSON.parse(storedTrades));
    } catch {}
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
      const allSymbols = [...uniqueSymbols, ...INDEX_SYMBOLS.map((i) => i.symbol)];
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
      setPriceData(newPriceData);

      const newTech: Record<string, Technicals> = {};
      historyResults.forEach(({ symbol, data }) => {
        newTech[symbol] = calculateTechnicals(data);
      });
      setTechnicalsData(newTech);

      // Update high prices using ref (avoids stale closure)
      const newHigh = { ...highPricesRef.current };
      holdingsRef.current.forEach((h) => {
        const p = newPriceData[h.symbol]?.price;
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
    const newTrade: Trade = {
      ...trade,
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
  }, []);

  const deleteTrade = useCallback((stockId: string, tradeId: string) => {
    setTrades((prev) => {
      const updated = {
        ...prev,
        [stockId]: (prev[stockId] ?? []).filter((t) => t.id !== tradeId),
      };
      try { localStorage.setItem('stockTrades', JSON.stringify(updated)); } catch {}
      return updated;
    });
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
      const q = priceData[holding.symbol];
      if (!q || q.price == null) return null;

      const tech = technicalsData[holding.symbol] ?? EMPTY_TECH;
      const indexQ = priceData[holding.indexSymbol];
      const indexChangePercent = indexQ?.changePercent ?? 0;
      const highPrice = highPrices[holding.id] ?? q.price;
      const fromHighPercent = ((q.price - highPrice) / highPrice) * 100;

      // Derive position from trade history if available; else use hardcoded defaults
      const holdingTrades = trades[holding.id] ?? [];
      let shares: number, avgPrice: number, totalCost: number;

      if (holdingTrades.length > 0) {
        const buys = holdingTrades.filter((t) => t.type === 'buy');
        const sells = holdingTrades.filter((t) => t.type === 'sell');
        const totalBuyShares = buys.reduce((s, t) => s + t.shares, 0);
        const totalSoldShares = sells.reduce((s, t) => s + t.shares, 0);
        const totalBuyAmount = buys.reduce((s, t) => s + t.amount, 0);
        shares = Math.max(0, totalBuyShares - totalSoldShares);
        avgPrice = totalBuyShares > 0 ? totalBuyAmount / totalBuyShares : holding.avgPrice;
        totalCost = avgPrice * shares;
      } else {
        shares = holding.shares;
        avgPrice = holding.avgPrice;
        totalCost = holding.totalCost;
      }

      const evalAmount = q.price * shares;
      const profit = evalAmount - totalCost;
      const profitRate = totalCost > 0 ? (profit / totalCost) * 100 : 0;

      return {
        ...holding,
        shares,
        avgPrice,
        totalCost,
        currentPrice: q.price,
        change: q.change ?? 0,
        changePercent: q.changePercent ?? 0,
        evalAmount,
        profit,
        profitRate,
        highPrice,
        fromHighPercent,
        technicals: tech,
        buySignals: calculateBuySignals(q.price, q.changePercent ?? 0, tech, fromHighPercent),
        sellSignals: calculateSellSignals(
          q.price, avgPrice, q.changePercent ?? 0, indexChangePercent, tech, fromHighPercent
        ),
      };
    });
  }, [priceData, technicalsData, highPrices, trades, holdings]);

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
        <OverviewTab
          stocks={computedStocks}
          indices={indices}
          loading={loading}
          onAddStock={() => setShowAddModal(true)}
        />
      ) : (
        <StockTab
          stock={computedStocks[activeTab - 1]}
          index={
            indices.find(
              (idx) => idx.symbol === holdings[activeTab - 1]?.indexSymbol
            ) ?? null
          }
          loading={loading}
          trades={trades[holdings[activeTab - 1]?.id ?? ''] ?? []}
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
