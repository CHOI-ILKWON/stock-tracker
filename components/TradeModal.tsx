'use client';

import { useState, useEffect } from 'react';
import { Trade } from '@/lib/types';

interface Props {
  type: 'buy' | 'sell';
  stockName: string;
  currency?: 'KRW' | 'USD';
  maxShares?: number;
  minDate?: string;
  dividendSources?: { id: string; label: string; date: string }[];
  onSubmit: (trade: Omit<Trade, 'id'>) => void;
  onClose: () => void;
}

export default function TradeModal({ type, stockName, currency = 'KRW', maxShares, minDate, dividendSources = [], onSubmit, onClose }: Props) {
  const [date, setDate] = useState(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }));
  const [funding, setFunding] = useState<'personal' | 'dividend'>('personal');
  const [dividendSourceId, setDividendSourceId] = useState('');
  const [price, setPrice] = useState('');
  const [shares, setShares] = useState('');

  const numPrice = (parseFloat(price) || 0);
  const numShares = (parseFloat(shares) || 0);
  const amount = numPrice * numShares;
  const isValid = Number.isFinite(numPrice) && Number.isFinite(numShares) && numPrice > 0 && numShares > 0 && !!date && (!minDate || date >= minDate) && (type !== 'sell' || maxShares == null || numShares <= maxShares) && (type !== 'buy' || funding !== 'dividend' || dividendSources.some(e => e.id === dividendSourceId && e.date <= date));

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Enter' && isValid) handleSubmit();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  });

  function handleSubmit() {
    if (!isValid) return;
    onSubmit({ type, date, price: numPrice, shares: numShares, amount, funding, dividendSourceId: type === 'buy' && funding === 'dividend' ? dividendSourceId : undefined });
  }

  const isBuy = type === 'buy';

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-sm"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-900">
            {stockName}&nbsp;
            <span className={isBuy ? 'text-red-500' : 'text-blue-500'}>
              {isBuy ? '매수' : '매도'}
            </span>
            &nbsp;등록
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">날짜</label>
            <input
              type="date"
              min={minDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">
              {isBuy ? '매수' : '매도'} 단가 ({currency})
            </label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0"
              min="0.000001"
              step="any"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">
              {isBuy ? '매수' : '매도'} 주수
            </label>
            <input
              type="number"
              value={shares}
              onChange={(e) => setShares(e.target.value)}
              placeholder="0"
              min="0.000001"
              step="any"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
            />
          </div>
          <div className="bg-gray-50 rounded-lg px-3 py-2.5 flex justify-between items-center">
            <span className="text-xs text-gray-500">{isBuy ? '매수' : '매도'}금액</span>
            <span className="text-sm font-bold text-gray-900 tabular-nums">
              {amount > 0 ? new Intl.NumberFormat('ko-KR').format(amount) + (currency === 'USD' ? ' USD' : '원') : '—'}
            </span>
          </div>
        </div>

        {isBuy && <label className="block px-5 pb-4 text-sm">매수 자금 <select value={funding} onChange={e => setFunding(e.target.value as 'personal' | 'dividend')}><option value="personal">본인 투자금</option><option value="dividend">배당금 재투자</option></select></label>}
        {isBuy && funding === 'dividend' && <label className="block px-5 pb-4 text-sm">사용한 배당금
          <select aria-label="사용한 배당금" className="block w-full mt-1 border rounded p-2" value={dividendSourceId} onChange={e => setDividendSourceId(e.target.value)}>
            <option value="">배당 기록 선택</option>
            {dividendSources.filter(e => e.date <= date).map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
          </select>
          {dividendSources.length === 0 && <span className="block text-xs text-gray-500 mt-1">종합 화면에서 배당금을 먼저 기록하세요.</span>}
        </label>}
        {/* Footer */}
        <div className="flex gap-2 px-5 pb-5">
          <button
            onClick={onClose}
            className="flex-1 py-2 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={!isValid}
            className={`flex-1 py-2 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-40 ${
              isBuy
                ? 'bg-red-500 hover:bg-red-600 disabled:bg-red-500'
                : 'bg-blue-500 hover:bg-blue-600 disabled:bg-blue-500'
            }`}
          >
            등록
          </button>
        </div>
      </div>
    </div>
  );
}
