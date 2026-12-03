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

  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">USD/KRW {fx?.price ? money(fx.price) : '조회 불가'} · {fx?.marketTime ? new Date(fx.marketTime * 1000).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) + ' KST' : '2026-12-03 잔고에서 역산한 참고 환율'}</p>
      <section className="bg-white border rounded-xl p-4 text-sm space-y-2">
        {(['US', 'KR'] as const).map(market => {
          const group = valid.filter(s => (s.market ?? 'KR') === market);
          const value = group.reduce((sum,s) => sum + s.evalAmount,0);
          const cost = group.reduce((sum,s) => sum + s.totalCost,0);
          return <p key={market}>{market === 'US' ? '미국' : '한국'} · 평가 {hasData ? money(value) : '—'} · 손익 {hasData ? money(value-cost) : '—'} · 수익률 {hasData ? fmtPct(cost ? (value-cost)/cost*100 : 0) : '—'}</p>;
        })}
        <p>보유 매수금액 {hasData ? money(totalCost) : '조회 불가'}</p>
        <p className="text-xs text-gray-500">신투 시작 원화 원가 합계는 제공 잔고 5,728,056원입니다. 종목별 원화 원가는 달러 원가 비중으로 배분했습니다. 추가 거래는 입력 당시 환율을 적용합니다.</p>
      </section>
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: '총 평가금액', value: hasData ? fmtKRW(totalEval) : '-', color: 'text-gray-900' },
          {
            label: '총 수익',
            value: hasData ? money(totalProfit) : '-',
            color: hasData ? profitColor(totalProfit) : 'text-gray-900',
          },
          {
            label: '총 수익률',
            value: hasData ? fmtPct(totalProfitRate) : '-',
            color: hasData ? profitColor(totalProfitRate) : 'text-gray-900',
          },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
            <div className="text-xs text-gray-400 mb-1">{label}</div>
            <div className={`text-sm font-bold ${color} leading-tight`}>{value}</div>
          </div>
        ))}
      </div>

      <section className="bg-white rounded-xl border p-4 text-sm space-y-2">
        <p>확인된 배당 재투자 매수액 {hasData ? money(originalStocks.reduce((sum,s) => sum + (s?.reinvestedCost ?? 0) * (s?.currency === 'USD' ? fx?.price ?? 0 : 1),0)) : '—'}</p>
        <p className="text-xs text-gray-500">시작 잔고의 본인 투자금은 미확정입니다. 앞으로 입력하는 매수는 선택한 자금 출처로 기록됩니다.</p>
        <p>연간 예상 배당 {originalStocks.every(s => s?.annualDividend != null) && hasData ? money(originalStocks.reduce((sum,s) => sum + (s?.annualDividend ?? 0) * (s?.currency === 'USD' ? fx?.price ?? 0 : 1),0)) : '조회 불가'}</p>
        <p>월평균 예상 배당 {originalStocks.every(s => s?.annualDividend != null) && hasData ? money(originalStocks.reduce((sum,s) => sum + (s?.annualDividend ?? 0) * (s?.currency === 'USD' ? fx?.price ?? 0 : 1),0)/12) : '조회 불가'}</p>
        <p className="text-xs text-gray-500">최근 12개월 배당 기준 세전 추정입니다. 실제 지급월별 예상액은 배당 일정 확인이 필요합니다.</p>
      </section>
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
