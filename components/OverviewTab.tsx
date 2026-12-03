'use client';

import { ComputedStock, IndexQuote, QuoteResult, StockHolding } from '@/lib/types';
import { money } from '@/lib/portfolio';
import { CashSummary } from './CashLedger';

function fmtPct(n: number) {
  return (n >= 0 ? '+' : '') + n.toFixed(2) + '%';
}
function profitColor(n: number) {
  if (n > 0) return 'text-red-500';
  if (n < 0) return 'text-blue-500';
  return 'text-gray-500';
}

interface Props {
  fx?: QuoteResult;
  stocks: (ComputedStock | null)[];
  openingHoldings: StockHolding[];
  cashSummary: CashSummary | null;
  indices: IndexQuote[];
  loading: boolean;
  onAddStock: () => void;
}

export default function OverviewTab({ stocks: originalStocks, openingHoldings, cashSummary, indices, loading, onAddStock, fx }: Props) {
  const stocks = originalStocks.map(s => s && s.currency === 'USD' ? fx?.price ? { ...s, evalAmount: s.evalAmount * fx.price, totalCost: s.costKrw ?? s.totalCost * fx.price, profit: s.evalAmount * fx.price - (s.costKrw ?? s.totalCost * fx.price) } : null : s);
  const valid = stocks.filter((s): s is ComputedStock => s !== null);
  const totalEval = valid.reduce((sum, s) => sum + s.evalAmount, 0);
  const totalCost = valid.reduce((sum, s) => sum + s.totalCost, 0);
  const totalProfit = totalEval - totalCost;
  const totalProfitRate = totalCost > 0 ? (totalProfit / totalCost) * 100 : 0;
  const hasData = valid.length > 0 && valid.length === stocks.length;
  const us = valid.filter(s => s.market === 'US');
  const kr = valid.filter(s => s.market !== 'US');
  const sum = (items: ComputedStock[], field: 'evalAmount' | 'totalCost') => items.reduce((n, s) => n + s[field], 0);
  const usEval = sum(us, 'evalAmount'), usCost = sum(us, 'totalCost');
  const krEval = sum(kr, 'evalAmount'), krCost = sum(kr, 'totalCost');
  const usDividendCost = us.reduce((n, s) => n + Math.min(s.totalCost, s.reinvestedCostKrw ?? 0), 0);
  const usPersonalCost = usCost - usDividendCost;
  const openingPersonalCost = openingHoldings.filter(h => h.snapshotDate && h.market === 'US').reduce((n, h) => {
    const cost = h.currency === 'USD' ? h.costKrw ?? 0 : h.totalCost;
    const reinvested = h.currency === 'USD'
      ? (h.reinvestedCost ?? 0) * (h.totalCost > 0 ? cost / h.totalCost : 0)
      : h.reinvestedCost ?? 0;
    return n + cost - reinvested;
  }, 0);
  const personalContributions = krCost + openingPersonalCost + (cashSummary?.openingCashKrw ?? 0) + (cashSummary?.depositsKrw ?? 0);
  const personalProfit = cashSummary?.complete && hasData
    ? totalEval + cashSummary.cashKrw + cashSummary.withdrawalsKrw - personalContributions
    : null;
  const personalRate = personalProfit != null && personalContributions > 0
    ? personalProfit / personalContributions * 100 : null;
  const annualDividend = originalStocks.every(s => s?.annualDividend != null) && hasData
    ? originalStocks.reduce((n,s) => n + (s?.annualDividend ?? 0) * (s?.currency === 'USD' ? fx?.price ?? 0 : 1),0) : null;
  const fmt = (n: number) => new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 }).format(Math.round(n));
  const fmtDividend = (n: number, currency: string) =>
    new Intl.NumberFormat('ko-KR', { maximumFractionDigits: currency === 'USD' ? 4 : 0 }).format(n);
  const cards = [
    { label: '총 투자금액', value: fmt(totalCost), usValue: fmt(usCost), krValue: fmt(krCost), color: 'text-gray-900' },
    { label: '총 평가금액', value: fmt(totalEval), usValue: fmt(usEval), krValue: fmt(krEval), color: 'text-gray-900' },
    { label: '총 수익', value: fmt(totalProfit), usValue: fmt(usEval-usCost), krValue: fmt(krEval-krCost), color: profitColor(totalProfit) },
    { label: '총 수익률', value: fmtPct(totalProfitRate), usValue: fmtPct(usCost ? (usEval-usCost)/usCost*100 : 0), krValue: fmtPct(krCost ? (krEval-krCost)/krCost*100 : 0), color: profitColor(totalProfitRate) },
  ];


  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">USD/KRW {fx?.price ? money(fx.price) : '조회 불가'} · {fx?.marketTime ? new Date(fx.marketTime * 1000).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) + ' KST' : '2026-12-03 잔고에서 역산한 참고 환율'}</p>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {cards.map(card => <div key={card.label} className="min-w-0 bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
          <div className="text-xs text-gray-400 mb-1">{card.label}</div>
          <div className={`font-bold tabular-nums whitespace-nowrap text-[clamp(15px,3.8vw,24px)] tracking-tight ${card.color}`}>{hasData ? card.value : '-'}</div>
          <div className="mt-1 text-[11px] leading-4 text-gray-500 tabular-nums whitespace-nowrap">
            <div>(한) {hasData ? card.krValue : '-'}</div>
            {card.label === '총 투자금액' ? (
              <>
                <div>(미) 내 돈 {hasData ? fmt(usPersonalCost) : '-'}</div>
                <div>(미) 배당 재투자 {hasData ? fmt(usDividendCost) : '-'}</div>
              </>
            ) : <div>(미) {hasData ? card.usValue : '-'}</div>}
            {card.label === '총 수익' && (
              <div className="mt-1 border-t border-gray-100 pt-1 text-gray-700">
                내 돈 기준(추정) {personalProfit == null ? '-' : fmt(personalProfit)}
              </div>
            )}
            {card.label === '총 수익률' && (
              <div className="mt-1 border-t border-gray-100 pt-1 text-gray-700">
                내 돈 기준(추정) {personalRate == null ? '-' : fmtPct(personalRate)}
              </div>
            )}
          </div>
        </div>)}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {[{label:'연간 예상 배당액',value:annualDividend},{label:'월평균 예상 배당액',value:annualDividend == null ? null : annualDividend/12}].map(item =>
          <div key={item.label} className="min-w-0 bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
            <div className="text-xs text-gray-400 mb-1 whitespace-nowrap">{item.label}</div>
            <div className="font-bold tabular-nums whitespace-nowrap text-[clamp(16px,4vw,22px)] tracking-tight">{item.value == null ? '-' : fmt(item.value)}</div>
          </div>)}
      </div>
      {/* Index cards */}
      <div className="grid grid-cols-2 gap-3">
        {indices.map((idx) => (
          <div key={idx.symbol} className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
            <div className="text-xs text-gray-400 mb-1">{idx.name}</div>
            <div className="text-base font-bold text-gray-900">
              {idx.price > 0
                ? idx.price.toLocaleString('ko-KR', { maximumFractionDigits: 2 })
                : loading ? '...' : '-'}
            </div>
            {idx.price > 0 && (
              <div className={`text-xs ${profitColor(idx.changePercent)}`}>
                {fmtPct(idx.changePercent)}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Stock table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <span className="text-sm font-semibold text-gray-700">보유 종목</span>
          <button
            onClick={onAddStock}
            className="flex items-center gap-1 px-3 py-1 bg-gray-900 text-white rounded-lg text-xs font-medium hover:bg-gray-700 transition-colors"
          >
            <span className="text-base leading-none">+</span> 종목 추가
          </button>
        </div>

        {stocks.length === 0 ? (
          <div className="py-10 text-center text-gray-400 text-sm">
            <div>등록된 종목이 없습니다</div>
            <div className="text-xs text-gray-300 mt-1">위 버튼으로 종목을 추가하세요</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm whitespace-nowrap">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="sticky left-0 z-10 bg-gray-50 px-3 py-3 text-left font-medium">종목</th>
                  {['평가금', '수익금', '수익률', '투자금', '주수', '주당 배당', '월평균 배당(원)'].map(label => (
                    <th key={label} className="px-3 py-3 text-right font-medium">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stocks.map((stock, i) => stock ? (
                  <tr key={stock.id} className="border-t border-gray-100">
                    <td className="sticky left-0 z-10 max-w-[140px] truncate bg-white px-3 py-3 font-medium text-gray-900" title={stock.name}>{stock.name}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmt(stock.evalAmount)}</td>
                    <td className={`px-3 py-3 text-right tabular-nums ${profitColor(stock.profit)}`}>{stock.totalCost > 0 ? fmt(stock.profit) : '-'}</td>
                    <td className={`px-3 py-3 text-right tabular-nums ${profitColor(stock.profit)}`}>{stock.totalCost > 0 ? fmtPct(stock.profit / stock.totalCost * 100) : '-'}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmt(stock.totalCost)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 5 }).format(stock.shares)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {stock.payoutPerShare == null ? '-' : stock.currency === 'USD'
                        ? `$${fmtDividend(stock.payoutPerShare, 'USD')}(${stock.dividendPeriod ?? '최근 지급'})`
                        : `${fmtDividend(stock.payoutPerShare, 'KRW')}원(${stock.dividendPeriod ?? '최근 지급'})`}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{stock.monthlyDividend == null ? '-' : fmt(stock.monthlyDividend * (stock.currency === 'USD' ? fx?.price ?? 0 : 1))}</td>
                  </tr>
                ) : (
                  <tr key={i} className="border-t border-gray-100">
                    <td colSpan={8} className="px-3 py-3 text-center text-xs text-gray-400">{loading ? '로딩 중...' : '시세 조회 불가'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
