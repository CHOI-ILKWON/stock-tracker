'use client';

import { useState, useEffect } from 'react';
import { Trade } from '@/lib/types';

interface Props {
  type: 'buy' | 'sell';
  stockName: string;
  onSubmit: (trade: Omit<Trade, 'id'>) => void;
  onClose: () => void;
}

export default function TradeModal({ type, stockName, onSubmit, onClose }: Props) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [price, setPrice] = useState('');
  const [shares, setShares] = useState('');

  const numPrice = Math.floor(parseFloat(price) || 0);
  const numShares = Math.floor(parseFloat(shares) || 0);
  const amount = numPrice * numShares;
  const isValid = numPrice > 0 && numShares > 0 && !!date;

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
    onSubmit({ type, date, price: numPrice, shares: numShares, amount });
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
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">
              {isBuy ? '매수' : '매도'} 단가 (원)
            </label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0"
              min="1"
              step="1"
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
              min="1"
              step="1"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
            />
          </div>
          <div className="bg-gray-50 rounded-lg px-3 py-2.5 flex justify-between items-center">
            <span className="text-xs text-gray-500">{isBuy ? '매수' : '매도'}금액</span>
            <span className="text-sm font-bold text-gray-900 tabular-nums">
              {amount > 0 ? new Intl.NumberFormat('ko-KR').format(amount) + '원' : '—'}
            </span>
          </div>
        </div>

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
