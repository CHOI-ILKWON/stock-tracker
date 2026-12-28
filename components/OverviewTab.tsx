'use client';

import { ComputedStock, IndexQuote, QuoteResult, StockHolding, Trade } from '@/lib/types';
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
  personalBasis: Record<string, number | null>;
  onPersonalBasisChange: (account: string, amount: number | null) => void;
  trades: Record<string, Trade[]>;
  indices: IndexQuote[];
  loading: boolean;
  onAddStock: () => void;
}

export default function OverviewTab({ stocks: originalStocks, openingHoldings, personalBasis, onPersonalBasisChange, trades, indices, loading, onAddStock, fx }: Props) {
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
  const accountOf = (h: StockHolding) => h.id.startsWith('mini_') || h.account === '미니스탁' ? 'mini' : 'shin';
  const snapshot = openingHoldings.filter(h => h.snapshotDate && h.market === 'US');
  const initialCost = (h: StockHolding) => h.currency === 'USD' ? h.costKrw ?? h.totalCost * (fx?.price ?? 0) : h.totalCost;
  const baseline = (account: string) => snapshot.filter(h => accountOf(h) === account).reduce((n, h) => n + initialCost(h), 0);
  const miniInitial = baseline('mini'), shinInitial = baseline('shin');
  const knownOpeningFor = (account: 'mini' | 'shin') => snapshot.filter(h => accountOf(h) === account).reduce((n, h) => n + (h.currency === 'USD'
    ? (h.reinvestedCost ?? 0) * (h.totalCost > 0 ? initialCost(h) / h.totalCost : 0)
    : h.reinvestedCost ?? 0), 0);
  const maxPersonal = (account: 'mini' | 'shin') => baseline(account) - knownOpeningFor(account);
  const isValidBasis = (account: 'mini' | 'shin') => personalBasis[account] != null && personalBasis[account]! >= 0 && personalBasis[account]! <= maxPersonal(account) + 0.01;
  const hasLaterSale = snapshot.some(h => (trades[h.id] ?? []).some(t => !t.historical && t.type === 'sell'));
  const classified = isValidBasis('mini') && isValidBasis('shin') && !hasLaterSale;
  const knownDividend = us.reduce((n, s) => n + Math.min(s.totalCost, s.reinvestedCostKrw ?? 0), 0);
  // Opening cost is classified only after the user supplies its personal-funded portion.
  // New buys use their recorded funding source; sells remove cost proportionally.
  const classifiedDividend = classified ? miniInitial - personalBasis.mini! + shinInitial - personalBasis.shin! +
    Math.max(0, knownDividend - snapshot.reduce((n,h) => n + (h.currency === 'USD'
      ? (h.reinvestedCost ?? 0) * (h.totalCost > 0 ? initialCost(h) / h.totalCost : 0)
      : h.reinvestedCost ?? 0),0)) : null;
  const usDividendCost = classifiedDividend == null ? knownDividend : Math.min(usCost, classifiedDividend);
  const usPersonalCost = classified ? usCost - usDividendCost : null;
  const pureBasis = classified ? krCost + usPersonalCost! : null;
  const personalProfit = pureBasis == null || !hasData ? null : totalEval - pureBasis;
  const personalRate = personalProfit != null && pureBasis! > 0 ? personalProfit / pureBasis! * 100 : null;
  const annualDividend = originalStocks.every(s => s?.annualDividend != null) && hasData
    ? originalStocks.reduce((n,s) => n + (s?.annualDividend ?? 0) * (s?.currency === 'USD' ? fx?.price ?? 0 : 1),0) : null;
  const fmt = (n: number) => new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 }).format(Math.round(n));
  const fmtDividend = (n: number, currency: string) =>
    new Intl.NumberFormat('ko-KR', { maximumFractionDigits: currency === 'USD' ? 4 : 0 }).format(n);
  const cards = [
    { label: '총 투자금액', value: fmt(totalCost), usValue: fmt(usCost), krValue: fmt(krCost), color: 'text-gray-900' },
    { label: '총 수익', value: fmt(totalProfit), usValue: fmt(usEval-usCost), krValue: fmt(krEval-krCost), color: profitColor(totalProfit) },
    { label: '총 평가금액', value: fmt(totalEval), usValue: fmt(usEval), krValue: fmt(krEval), color: 'text-gray-900' },
    { label: '총 수익률', value: fmtPct(totalProfitRate), usValue: fmtPct(usCost ? (usEval-usCost)/usCost*100 : 0), krValue: fmtPct(krCost ? (krEval-krCost)/krCost*100 : 0), color: profitColor(totalProfitRate) },
  ];


  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">USD/KRW {fx?.price ? money(fx.price) : '조회 불가'} · {fx?.marketTime ? new Date(fx.marketTime * 1000).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) + ' KST' : '2026-12-03 잔고에서 역산한 참고 환율'}</p>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {cards.map(card => <div key={card.label} className={`min-w-0 bg-white rounded-xl p-3 border border-gray-100 shadow-sm ${card.label === '총 투자금액' || card.label === '총 수익' ? 'col-span-2' : ''}`}>
          <div className="text-xs text-gray-400 mb-1">{card.label}</div>
          {card.label === '총 투자금액' || card.label === '총 수익' ? (
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-gray-500">내 돈 기준</div>
                <div className={`font-bold tabular-nums whitespace-nowrap text-[clamp(17px,4.5vw,26px)] tracking-tight ${card.label === '총 수익' && personalProfit != null ? profitColor(personalProfit) : 'text-gray-900'}`}>
                  {hasData && pureBasis != null ? fmt(card.label === '총 투자금액' ? pureBasis : personalProfit!) : '-'}
                </div>
              </div>
              <span className="pb-1 text-gray-300">/</span>
              <div className="min-w-0">
                <div className="text-[11px] text-gray-500">전체 기준</div>
                <div className={`font-bold tabular-nums whitespace-nowrap text-[clamp(17px,4.5vw,26px)] tracking-tight ${card.color}`}>
                  {hasData ? card.value : '-'}
                </div>
              </div>
            </div>
          ) : <div className={`font-bold tabular-nums whitespace-nowrap text-[clamp(15px,3.8vw,24px)] tracking-tight ${card.color}`}>{hasData ? card.value : '-'}</div>}
          <div className="mt-1 text-[11px] leading-4 text-gray-500 tabular-nums whitespace-nowrap">
            <div>(한){card.label === '총 수익' ? ' 수익' : ''} {hasData ? card.krValue : '-'}</div>
            {card.label === '총 투자금액' ? (
              <>
                <div>(미) 내 돈 {hasData && usPersonalCost != null ? fmt(usPersonalCost) : '-'}</div>
                <div>(미) 배당 재투자 {hasData && classified ? fmt(usDividendCost) : '-'}</div>
                {!classified && <div>(미) 미분류 {hasData ? fmt(usCost - knownDividend) : '-'}</div>}
              </>
            ) : <div>(미) {card.label === '총 수익' || card.label === '총 수익률' ? '전체 ' : ''}{hasData ? card.usValue : '-'}</div>}
            {card.label === '총 수익' && <div>(미) 내 돈 기준 {usPersonalCost == null || !hasData ? '-' : fmt(usEval - usPersonalCost)}</div>}
            {card.label === '총 수익률' && (
              <div className="mt-1 border-t border-gray-100 pt-1 text-gray-700">
                <div>(미) 내 돈 기준 {usPersonalCost == null || !hasData || usPersonalCost <= 0 ? '-' : fmtPct((usEval - usPersonalCost) / usPersonalCost * 100)}</div>
                <div>전체 내 돈 기준 {personalRate == null ? '-' : fmtPct(personalRate)}</div>
              </div>
            )}
          </div>
        </div>)}
      </div>
      <div className="bg-white rounded-xl border border-gray-100 p-3 text-xs text-gray-600">
        <div className="font-semibold text-gray-800 mb-2">미국 주식 최초 내 돈 매수원금</div>
        <div className="grid grid-cols-2 gap-2">
          {([['mini', '미니스탁', maxPersonal('mini')], ['shin', '신한투자', maxPersonal('shin')]] as const).map(([account, name, maximum]) =>
            <label key={account} className="min-w-0">
              <span>{name} (최대 {fmt(maximum)})</span>
              <input aria-label={name + ' 최초 내 돈 매수원금'} type="number" min="0" max={maximum} step="any"
                value={personalBasis[account] ?? ''} placeholder="원 단위 입력"
                onChange={e => onPersonalBasisChange(account, e.target.value === '' ? null : Number(e.target.value))}
                className="block w-full mt-1 rounded-lg border border-gray-200 p-2" />
              {personalBasis[account] != null && !isValidBasis(account) && <span className="text-red-500">0~{fmt(maximum)} 사이로 입력</span>}
            </label>)}
        </div>
        {hasLaterSale && <div className="mt-2 text-red-500">이후 매도한 종목이 있어 정확한 원금 배분을 다시 확인해야 합니다.</div>}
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

