'use client';

import { ComputedStock, IndexQuote, QuoteResult } from '@/lib/types';
import { money } from '@/lib/portfolio';
import SignalBadge from './SignalBadge';

function fmtKRW(n: number) {
  return new Intl.NumberFormat('ko-KR').format(Math.round(Math.abs(n))) + '원';
}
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
  indices: IndexQuote[];
  loading: boolean;
  onAddStock: () => void;
}

export default function OverviewTab({ stocks: originalStocks, indices, loading, onAddStock, fx }: Props) {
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
  const annualDividend = originalStocks.every(s => s?.annualDividend != null) && hasData
    ? originalStocks.reduce((n,s) => n + (s?.annualDividend ?? 0) * (s?.currency === 'USD' ? fx?.price ?? 0 : 1),0) : null;
  const fmt = (n: number) => new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 }).format(Math.round(n));
  const cards = [
    { label: '총 투자금액', value: fmt(totalCost), usValue: fmt(usCost), krValue: fmt(krCost), color: 'text-gray-900' },
    { label: '총 평가금액', value: fmt(totalEval), usValue: fmt(usEval), krValue: fmt(krEval), color: 'text-gray-900' },
    { label: '총 수익', value: fmt(totalProfit), usValue: fmt(usEval-usCost), krValue: fmt(krEval-krCost), color: profitColor(totalProfit) },
    { label: '총 수익률', value: fmtPct(totalProfitRate), usValue: fmtPct(usCost ? (usEval-usCost)/usCost*100 : 0), krValue: fmtPct(krCost ? (krEval-krCost)/krCost*100 : 0), color: profitColor(totalProfitRate) },
  ];


  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">USD/KRW {fx?.price ? money(fx.price) : '조회 불가'} · {fx?.marketTime ? new Date(fx.marketTime * 1000).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) + ' KST' : '2026-12-03 잔고에서 역산한 참고 환율'}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
        {cards.map(card => <div key={card.label} className="min-w-0 bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <div className="text-xs text-gray-400 mb-1">{card.label}</div>
          <div className={`font-bold tabular-nums whitespace-nowrap text-[clamp(20px,6vw,30px)] tracking-tight ${card.color}`}>{hasData ? card.value : '-'}</div>
          <div className="mt-1 text-xs text-gray-500 tabular-nums whitespace-nowrap">(한) {hasData ? card.krValue : '-'} + (미) {hasData ? card.usValue : '-'}</div>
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
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  {['종목', '현재가', '수익', '수익률', '고점대비', '신호'].map((h, i) => (
                    <th
                      key={h}
                      className={`px-3 py-2.5 text-xs font-medium text-gray-500 ${
                        i === 0 ? 'text-left' : i === 5 ? 'text-center' : 'text-right'
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stocks.map((stock, i) =>
                  stock ? (
                    <tr
                      key={stock.id}
                      className="border-t border-gray-50 hover:bg-gray-50/50"
                    >
                      <td className="px-3 py-2.5 font-medium text-gray-900 whitespace-nowrap">
                        {stock.name}
                      </td>
                      <td className="px-3 py-2.5 text-right text-gray-700 tabular-nums">
                        {stock.currentPrice > 0
                          ? money(stock.currentPrice, stock.currency)
                          : '-'}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums ${
                          stock.totalCost > 0 ? profitColor(stock.profit) : 'text-gray-400'
                        }`}
                      >
                        {stock.totalCost > 0
                          ? money(stock.profit)
                          : '—'}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums ${
                          stock.totalCost > 0 ? profitColor(stock.profitRate) : 'text-gray-400'
                        }`}
                      >
                        {stock.totalCost > 0 ? fmtPct(stock.profit / stock.totalCost * 100) : '—'}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums ${profitColor(
                          stock.fromHighPercent
                        )}`}
                      >
                        {fmtPct(stock.fromHighPercent)}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="flex flex-wrap gap-1 justify-center">
                          {stock.buySignals.map((s) => (
                            <SignalBadge key={s} signal={s} />
                          ))}
                          {stock.sellSignals.map((s) => (
                            <SignalBadge key={s} signal={s} />
                          ))}
                          {stock.buySignals.length === 0 &&
                            stock.sellSignals.length === 0 && (
                              <span className="text-xs text-gray-300">—</span>
                            )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr key={i} className="border-t border-gray-50">
                      <td
                        colSpan={6}
                        className="px-3 py-2.5 text-center text-gray-400 text-xs"
                      >
                        {loading ? '로딩 중...' : '데이터 없음'}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
