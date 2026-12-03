'use client';

import { useState, useEffect } from 'react';
import { StockHolding } from '@/lib/types';

interface Props {
  onSubmit: (holding: StockHolding) => void;
  onClose: () => void;
}

export default function AddStockModal({ onSubmit, onClose }: Props) {
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [indexSymbol, setIndexSymbol] = useState<'^KS11' | '^KQ11' | '^GSPC'>('^KS11');
  const [account, setAccount] = useState<'미니스탁' | '신한투자'>('미니스탁');

  const isValid = name.trim().length > 0 && symbol.trim().length > 0;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  function handleSubmit() {
    if (!isValid) return;
    onSubmit({
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      symbol: symbol.trim(),
      name: name.trim(),
      shares: 0,
      avgPrice: 0,
      totalCost: 0,
      indexSymbol,
      market: indexSymbol === '^GSPC' ? 'US' : 'KR',
      currency: indexSymbol === '^GSPC' ? 'USD' : 'KRW',
      account: indexSymbol === '^GSPC' ? account : undefined,
    });
  }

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
          <h2 className="text-base font-bold text-gray-900">종목 추가</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3">
          {indexSymbol === '^GSPC' && <label className="block text-xs text-gray-500">
            계좌
            <select value={account} onChange={e => setAccount(e.target.value as '미니스탁' | '신한투자')} className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900">
              <option value="미니스탁">미니스탁</option>
              <option value="신한투자">신한투자</option>
            </select>
          </label>}
          <div>
            <label className="block text-xs text-gray-500 mb-1">종목명</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 삼성SDI"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">
              종목코드{' '}
              <span className="text-gray-400 font-normal">(Yahoo Finance 심볼)</span>
            </label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
              placeholder="예: 006400.KS"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gray-300"
            />
            <p className="text-xs text-gray-400 mt-1">
              KOSPI 상장: XXXXXX<span className="font-semibold">.KS</span>
              &nbsp;·&nbsp;
              KOSDAQ 상장: XXXXXX<span className="font-semibold">.KQ</span>
            </p>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-2">비교 지수</label>
            <div className="flex gap-4">
              {(['^KS11', '^KQ11', '^GSPC'] as const).map((s) => (
                <label key={s} className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="radio"
                    name="indexSymbol"
                    value={s}
                    checked={indexSymbol === s}
                    onChange={() => setIndexSymbol(s)}
                    className="accent-gray-900 w-4 h-4"
                  />
                  <span className="text-sm text-gray-700">
                    {s === '^KS11' ? 'KOSPI' : s === '^GSPC' ? '미국' : 'KOSDAQ'}
                  </span>
                </label>
              ))}
            </div>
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
            className="flex-1 py-2 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-700 disabled:opacity-40 transition-colors"
          >
            추가
          </button>
        </div>
      </div>
    </div>
  );
}
