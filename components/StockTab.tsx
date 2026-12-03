'use client';

import { useState } from 'react';
import { ComputedStock, IndexQuote, Trade } from '@/lib/types';
import { money } from '@/lib/portfolio';
import SignalBadge from './SignalBadge';
import TradeModal from './TradeModal';
import { CashEntry } from './CashLedger';

function fmtPct(n: number) {
  return (n >= 0 ? '+' : '') + n.toFixed(2) + '%';
}
function profitColor(n: number) {
  if (n > 0) return 'text-red-500';
  if (n < 0) return 'text-blue-500';
  return 'text-gray-500';
}

interface Props {
  stock: ComputedStock | null;
  index: IndexQuote | null;
  loading: boolean;
  trades: Trade[];
  dividendsReceived: CashEntry[];
  dividendSources: { id: string; date: string; label: string }[];
  onAddTrade: (trade: Omit<Trade, 'id'>) => void;
  onDeleteTrade: (tradeId: string) => void;
  onDeleteStock: () => void;
}

export default function StockTab({
  stock,
  index,
  loading,
  trades,
  dividendsReceived,
  dividendSources,
  onAddTrade,
  onDeleteTrade,
  onDeleteStock,
}: Props) {
  const [modal, setModal] = useState<'buy' | 'sell' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!stock) {
    return (
      <div className="text-center py-12 text-gray-400 text-sm">
        {loading ? '데이터를 불러오는 중...' : '데이터 없음'}
      </div>
    );
  }

  const fmtKRW = (n: number) => money(Math.abs(n), stock.currency);
  const { technicals: tech } = stock;
  const sortedTrades = [...trades].sort((a, b) => b.date.localeCompare(a.date));
  const hasTradeData = trades.length > 0;

  return (
    <div className="space-y-4">
      {stock.market === 'US' && <div className="bg-white rounded-xl p-3 border border-gray-100 text-sm">
        <div className="font-semibold">받은 배당금 (세후)</div>
        {dividendsReceived.length ? <>
          <div className="mt-1 text-gray-700">누적 {new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 }).format(dividendsReceived.reduce((n,e) => n + e.amount * (e.currency === 'USD' ? 1 : 0), 0))} USD
          {dividendsReceived.some(e => e.currency === 'KRW') && ` · ${new Intl.NumberFormat('ko-KR').format(dividendsReceived.filter(e => e.currency === 'KRW').reduce((n,e) => n + e.amount, 0))}원`}</div>
          <div className="mt-1 text-xs text-gray-500">{dividendsReceived.map(e => `${e.date} ${money(e.amount,e.currency)}`).join(' · ')}</div>
        </> : <div className="mt-1 text-xs text-gray-500">종합 화면의 계좌별 잔여 현금에서 배당 지급 종목을 선택해 기록하세요.</div>}
      </div>}
      {stock.quoteIsSnapshot && <p className="text-xs text-amber-700">실시간 조회 대기 또는 실패 · {stock.snapshotDate} 제공 잔고의 가격입니다.</p>}
      {/* Price summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
          <div className="text-xs text-gray-400 mb-1">현재가</div>
          <div className="text-base font-bold text-gray-900 tabular-nums">
            {stock.currentPrice > 0
              ? stock.currentPrice.toLocaleString('ko-KR') + (stock.currency === 'USD' ? ' USD' : '원')
              : '-'}
          </div>
          <div className={`text-xs ${profitColor(stock.changePercent)}`}>
            {stock.currentPrice > 0 ? fmtPct(stock.changePercent) : '-'}
          </div>
        </div>
        <div className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
          <div className="text-xs text-gray-400 mb-1">평가손익</div>
          <div
            className={`text-base font-bold tabular-nums ${
              stock.totalCost > 0 ? profitColor(stock.profit) : 'text-gray-400'
            }`}
          >
            {stock.totalCost > 0
              ? (stock.profit >= 0 ? '+' : '−') + fmtKRW(stock.profit)
              : '—'}
          </div>
        </div>
        <div className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
          <div className="text-xs text-gray-400 mb-1">수익률</div>
          <div
            className={`text-base font-bold ${
              stock.totalCost > 0 ? profitColor(stock.profitRate) : 'text-gray-400'
            }`}
          >
            {stock.totalCost > 0 ? fmtPct(stock.profitRate) : '—'}
          </div>
        </div>
        <div className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
          <div className="text-xs text-gray-400 mb-1">고점대비</div>
          <div className={`text-base font-bold ${profitColor(stock.fromHighPercent)}`}>
            {fmtPct(stock.fromHighPercent)}
          </div>
          <div className="text-xs text-gray-400 tabular-nums">
            고점 {stock.highPrice.toLocaleString('ko-KR')}원
          </div>
        </div>
      </div>

      {/* Holdings */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-700">보유 정보</h3>
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${
              hasTradeData
                ? 'bg-gray-100 text-gray-500'
                : 'bg-yellow-50 text-yellow-600'
            }`}
          >
            {hasTradeData ? '매매내역 기반' : '기본값'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-y-3">
          {[
            { label: '보유주수', value: `${stock.shares}주` },
            { label: '평균단가', value: stock.avgPrice > 0 ? fmtKRW(stock.avgPrice) : '—' },
            { label: '매수총액', value: stock.totalCost > 0 ? fmtKRW(stock.totalCost) : '—' },
            { label: '평가금액', value: stock.evalAmount > 0 ? fmtKRW(stock.evalAmount) : '—' },
          ].map(({ label, value }) => (
            <div key={label}>
              <div className="text-xs text-gray-400">{label}</div>
              <div className="text-sm font-medium text-gray-900 tabular-nums">{value}</div>
            </div>
          ))}
        </div>
      </div>

      <section className="bg-white rounded-xl p-4 border border-gray-100 text-sm space-y-2">
        <p>확인된 배당 재투자 매수액 {money(stock.reinvestedCost ?? 0, stock.currency)}</p>
        <p className="text-xs text-gray-500">이전 투자금의 자금 출처는 기존 장부 대조 중입니다.</p>
        <p>연간 예상 배당 {stock.annualDividend == null ? '조회 불가' : money(stock.annualDividend, stock.currency)}</p>
        <p>월평균 예상 배당 {stock.monthlyDividend == null ? '조회 불가' : money(stock.monthlyDividend, stock.currency)}</p>
        <p className="text-xs text-gray-500">최근 12개월 주당 배당 × 현재 수량 기준 세전 추정입니다. 월평균은 연간 추정액 ÷ 12입니다.</p>
      </section>
      {/* Technicals */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">기술 지표</h3>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <div className="text-xs text-gray-400">20일 MA</div>
            <div className="text-sm font-medium text-gray-900 tabular-nums">
              {tech.ma20 != null
                ? tech.ma20.toLocaleString('ko-KR', { maximumFractionDigits: 0 }) + (stock.currency === 'USD' ? ' USD' : '원')
                : '-'}
            </div>
            {tech.ma20 != null && (
              <div
                className={`text-xs ${
                  stock.currentPrice > tech.ma20 ? 'text-red-500' : 'text-blue-500'
                }`}
              >
                {stock.currentPrice > tech.ma20 ? '▲ 위' : '▼ 아래'}
              </div>
            )}
          </div>
          <div>
            <div className="text-xs text-gray-400">60일 MA</div>
            <div className="text-sm font-medium text-gray-900 tabular-nums">
              {tech.ma60 != null
                ? tech.ma60.toLocaleString('ko-KR', { maximumFractionDigits: 0 }) + (stock.currency === 'USD' ? ' USD' : '원')
                : '-'}
            </div>
            {tech.ma60 != null && (
              <div
                className={`text-xs ${
                  stock.currentPrice > tech.ma60 ? 'text-red-500' : 'text-blue-500'
                }`}
              >
                {stock.currentPrice > tech.ma60 ? '▲ 위' : '▼ 아래'}
              </div>
            )}
          </div>
          <div>
            <div className="text-xs text-gray-400">RSI (14)</div>
            <div
              className={`text-sm font-medium tabular-nums ${
                tech.rsi14 == null
                  ? 'text-gray-900'
                  : tech.rsi14 > 70
                  ? 'text-red-500'
                  : tech.rsi14 < 30
                  ? 'text-blue-500'
                  : 'text-gray-900'
              }`}
            >
              {tech.rsi14 != null ? tech.rsi14.toFixed(1) : '-'}
            </div>
            {tech.rsi14 != null && (
              <div className="text-xs text-gray-400">
                {tech.rsi14 > 70 ? '과매수' : tech.rsi14 < 30 ? '과매도' : '중립'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Signals */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">매매 신호</h3>
        <div className="space-y-3">
          <div>
            <div className="text-xs text-gray-400 mb-1.5">매수 신호</div>
            <div className="flex flex-wrap gap-1.5">
              {stock.buySignals.length > 0 ? (
                stock.buySignals.map((s) => <SignalBadge key={s} signal={s} />)
              ) : (
                <span className="text-xs text-gray-400">해당 없음</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-xs text-gray-400 mb-1.5">매도 신호</div>
            <div className="flex flex-wrap gap-1.5">
              {stock.sellSignals.length > 0 ? (
                stock.sellSignals.map((s) => <SignalBadge key={s} signal={s} />)
              ) : (
                <span className="text-xs text-gray-400">해당 없음</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Index comparison */}
      {index && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            지수 비교 ({index.name})
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="text-xs text-gray-400">지수 현재</div>
              <div className="text-sm font-medium text-gray-900 tabular-nums">
                {index.price > 0
                  ? index.price.toLocaleString('ko-KR', { maximumFractionDigits: 2 })
                  : '-'}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-400">지수 등락</div>
              <div className={`text-sm font-medium ${profitColor(index.changePercent)}`}>
                {index.price > 0 ? fmtPct(index.changePercent) : '-'}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-400">종목 − 지수</div>
              <div
                className={`text-sm font-medium ${profitColor(
                  stock.changePercent - index.changePercent
                )}`}
              >
                {index.price > 0
                  ? fmtPct(stock.changePercent - index.changePercent)
                  : '-'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Trade history */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-700">매매 내역</h3>
          <div className="flex gap-2">
            <button
              onClick={() => setModal('buy')}
              className="px-3 py-1 bg-red-50 text-red-600 border border-red-200 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors"
            >
              매수 등록
            </button>
            <button
              onClick={() => setModal('sell')}
              className="px-3 py-1 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg text-xs font-medium hover:bg-blue-100 transition-colors"
            >
              매도 등록
            </button>
          </div>
        </div>

        {sortedTrades.length === 0 ? (
          <div className="text-center py-5 text-gray-400 text-xs">
            <div>매매 내역이 없습니다</div>
            <div className="text-gray-300 mt-1">등록하면 보유주수·평균단가가 자동 계산됩니다</div>
          </div>
        ) : (
          <>
            {/* Summary row */}
            {!stock.snapshotDate && (() => {
              const buys = trades.filter((t) => t.type === 'buy');
              const sells = trades.filter((t) => t.type === 'sell');
              const totalBuyShares = buys.reduce((s, t) => s + t.shares, 0);
              const totalSoldShares = sells.reduce((s, t) => s + t.shares, 0);
              const totalBuyAmt = buys.reduce((s, t) => s + t.amount, 0);
              const totalSellAmt = sells.reduce((s, t) => s + t.amount, 0);
              return (
                <div className="grid grid-cols-3 gap-2 mb-3 pb-3 border-b border-gray-100">
                  <div>
                    <div className="text-xs text-gray-400">총 매수</div>
                    <div className="text-xs font-medium text-red-500 tabular-nums">
                      {totalBuyShares}주
                    </div>
                    <div className="text-xs text-gray-500 tabular-nums">{fmtKRW(totalBuyAmt)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400">총 매도</div>
                    <div className="text-xs font-medium text-blue-500 tabular-nums">
                      {totalSoldShares}주
                    </div>
                    <div className="text-xs text-gray-500 tabular-nums">
                      {totalSellAmt > 0 ? fmtKRW(totalSellAmt) : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400">보유</div>
                    <div className="text-xs font-medium text-gray-900 tabular-nums">
                      {totalBuyShares - totalSoldShares}주
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Rows */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left pb-2 text-gray-400 font-medium">날짜</th>
                    <th className="text-right pb-2 text-gray-400 font-medium">구분</th>
                    <th className="text-right pb-2 text-gray-400 font-medium">단가</th>
                    <th className="text-right pb-2 text-gray-400 font-medium">주수</th>
                    <th className="text-right pb-2 text-gray-400 font-medium">금액</th>
                    <th className="w-6" />
                  </tr>
                </thead>
                <tbody>
                  {sortedTrades.map((trade) => (
                    <tr key={trade.id} className="border-b border-gray-50 last:border-0">
                      <td className="py-2 text-gray-500">{trade.date}</td>
                      <td
                        className={`py-2 text-right font-semibold ${
                          trade.type === 'buy' ? 'text-red-500' : 'text-blue-500'
                        }`}
                      >
                        {trade.type === 'buy' ? '매수' : '매도'}{trade.historical ? ' (시작 잔고에 포함)' : trade.funding === 'dividend' ? ' (배당)' : ''}
                      </td>
                      <td className="py-2 text-right text-gray-700 tabular-nums">
                        {trade.price.toLocaleString('ko-KR')}
                      </td>
                      <td className="py-2 text-right text-gray-700 tabular-nums">
                        {trade.shares}주
                      </td>
                      <td className="py-2 text-right text-gray-700 tabular-nums">
                        {trade.amount.toLocaleString('ko-KR')}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          onClick={() => onDeleteTrade(trade.id)}
                          className="text-gray-300 hover:text-red-400 transition-colors"
                          title="삭제"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Delete stock section */}
      <div className="pt-1 pb-2">
        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="w-full py-2 text-xs text-gray-400 hover:text-red-400 transition-colors"
          >
            종목 삭제
          </button>
        ) : (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <p className="text-sm text-red-700 text-center mb-3">
              <strong>{stock.name}</strong> 종목과 모든 매매 내역을 삭제합니다.
              <br />
              <span className="text-xs font-normal">되돌릴 수 없습니다.</span>
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDelete(false)}
                className="flex-1 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 bg-white hover:bg-gray-50 transition-colors"
              >
                취소
              </button>
              <button
                onClick={onDeleteStock}
                className="flex-1 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-colors"
              >
                삭제 확인
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Trade modal */}
      {modal && (
        <TradeModal
          dividendSources={dividendSources}
          type={modal}
          maxShares={stock.shares}
          minDate={stock.snapshotDate}
          currency={stock.currency}
          stockName={stock.name}
          onSubmit={(trade) => {
            onAddTrade(trade);
            setModal(null);
          }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
