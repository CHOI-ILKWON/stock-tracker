'use client';

import { useState } from 'react';
import { StockHolding, Trade } from '@/lib/types';
import { CashEntry } from './CashLedger';

type Input = { account: 'mini' | 'shin'; date: string; sourceId: string; targetId: string;
  dividendUsd: number; shares: number; purchaseKrw: number; remainder: number };

export default function DividendReinvestment({ holdings, entries, trades, onSave }: {
  holdings: StockHolding[]; entries: CashEntry[]; trades: Record<string, Trade[]>;
  onSave: (input: Input) => string | null;
}) {
  const [account, setAccount] = useState<'mini' | 'shin'>('mini');
  const [date, setDate] = useState(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }));
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [dividendUsd, setDividendUsd] = useState('');
  const [purchaseKrw, setPurchaseKrw] = useState('');
  const [shares, setShares] = useState('');
  const [remainder, setRemainder] = useState('');
  const [error, setError] = useState('');
  const accountHoldings = holdings.filter(h => h.market === 'US' &&
    (h.id.startsWith(account + '_') || h.account === (account === 'mini' ? '미니스탁' : '신한투자')));
  const getName = (id?: string) => holdings.find(h => h.id === id)?.name ?? '종목';
  const linked = entries.filter(e => e.kind === 'dividend' && e.targetId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const format = (value: number, digits = 0) => value.toLocaleString('ko-KR', { maximumFractionDigits: digits });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = onSave({ account, date, sourceId, targetId,
      dividendUsd: Number(dividendUsd), purchaseKrw: Number(purchaseKrw),
      shares: Number(shares), remainder: Number(remainder || 0) });
    if (result) { setError(result); return; }
    setError(''); setDividendUsd(''); setPurchaseKrw(''); setShares(''); setRemainder('');
    setSourceId(''); setTargetId('');
  }

  const field = 'w-full min-w-0 border border-gray-200 rounded-lg px-3 py-2 bg-white text-sm';
  return <section className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 text-sm">
    <h3 className="font-semibold text-gray-900">배당 · 재투자</h3>
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-gray-500">계좌
          <select className={field} value={account} onChange={e => { setAccount(e.target.value as 'mini' | 'shin'); setSourceId(''); setTargetId(''); }}>
            <option value="mini">미니스탁</option><option value="shin">신한투자</option>
          </select>
        </label>
        <label className="text-xs text-gray-500">날짜<input type="date" required className={field} value={date} onChange={e => setDate(e.target.value)} /></label>
        <label className="text-xs text-gray-500">배당 받은 종목
          <select className={field} required value={sourceId} onChange={e => setSourceId(e.target.value)}>
            <option value="">선택</option>{accountHoldings.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-gray-500">매수할 종목
          <select className={field} required value={targetId} onChange={e => setTargetId(e.target.value)}>
            <option value="">선택</option>{accountHoldings.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-gray-500">받은 배당금 · 세후 USD
          <input className={field} type="number" inputMode="decimal" step="any" min="0.000001" required value={dividendUsd} onChange={e => setDividendUsd(e.target.value)} placeholder="0" />
        </label>
        <label className="text-xs text-gray-500">실제 매수금 · KRW
          <input className={field} type="number" inputMode="decimal" step="any" min="0.01" required value={purchaseKrw} onChange={e => setPurchaseKrw(e.target.value)} placeholder="0" />
        </label>
        <label className="text-xs text-gray-500">매수 주수
          <input className={field} type="number" inputMode="decimal" step="any" min="0.000001" required value={shares} onChange={e => setShares(e.target.value)} placeholder="0" />
        </label>
        <label className="text-xs text-gray-500">남은 배당금 · {account === 'mini' ? 'KRW' : 'USD'}
          <input className={field} type="number" inputMode="decimal" step="any" min="0" required value={remainder} onChange={e => setRemainder(e.target.value)} placeholder="0" />
        </label>
      </div>
      {error && <p role="alert" className="text-red-600 text-xs">{error}</p>}
      <button className="bg-gray-900 text-white rounded-lg px-4 py-2 font-medium" type="submit">배당과 매수 저장</button>
    </form>
    {linked.length > 0 && <div className="border-t pt-2 space-y-1">
      {linked.map(e => {
        const matched = (trades[e.targetId!] ?? []).find(t => t.dividendSourceId === e.id);
        return <div key={e.id} className="text-xs text-gray-600 flex flex-wrap gap-x-2 border-b border-gray-50 py-1">
          <span>{e.date} · {e.account === 'mini' ? '미니' : '신한'}</span>
          <span>{getName(e.stockId)} 배당 ${format(e.amount, 4)}</span>
          <span>→ {getName(e.targetId)} {format(matched?.shares ?? 0, 6)}주 · {format(e.purchaseKrw ?? 0)}원</span>
          <span>잔액 {format(e.remainder ?? 0, e.account === 'mini' ? 0 : 4)}{e.account === 'mini' ? '원' : '달러'}</span>
        </div>;
      })}
    </div>}
  </section>;
}
