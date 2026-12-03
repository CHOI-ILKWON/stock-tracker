'use client';
import { useEffect, useState } from 'react';
import { money } from '@/lib/portfolio';
interface Entry { id: string; date: string; amount: number }
export default function DividendLedger({ stockId, currency = 'KRW' }: { stockId: string; currency?: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [date, setDate] = useState(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }));
  const [amount, setAmount] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    try { setEntries(JSON.parse(localStorage.getItem(`dividends:${stockId}`) ?? '[]')); setError(''); setReady(true); }
    catch { setError('저장된 배당 내역을 읽지 못했습니다.'); }
  }, [stockId]);
  function save(next: Entry[]) {
    try { localStorage.setItem(`dividends:${stockId}`, JSON.stringify(next)); setEntries(next); setError(''); }
    catch { setError('저장에 실패했습니다. 브라우저 저장 공간을 확인해 주세요.'); }
  }
  return <section className="bg-white rounded-xl border p-4 text-sm space-y-3">
    <h3 className="font-semibold">배당 수령 기록</h3>
    <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); const value = Number(amount); if (!ready || !date || !Number.isFinite(value) || value <= 0) return; const entry = { id: editingId ?? crypto.randomUUID(), date, amount: value }; save(editingId ? entries.map(e => e.id === editingId ? entry : e) : [...entries, entry]); setAmount(''); setEditingId(null); }}>
      <input aria-label="배당 수령일" type="date" required value={date} onChange={e => setDate(e.target.value)} className="border rounded p-2" />
      <input aria-label="배당 실수령액" type="number" required min="0.000001" step="any" placeholder={`실수령액 (${currency})`} value={amount} onChange={e => setAmount(e.target.value)} className="border rounded p-2 w-44" />
      <button disabled={!ready} className="bg-gray-900 text-white rounded px-3">{editingId ? '수정 저장' : '배당 추가'}</button>
    </form>
    <p className="text-xs text-gray-500">배당을 재투자하면 매수 등록에서 ‘배당금 재투자’를 선택해 주세요. 기록은 현재 브라우저에 저장됩니다.</p>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    {[...entries].sort((a,b) => b.date.localeCompare(a.date)).map(entry => <div key={entry.id} className="flex justify-between border-t pt-2"><span>{entry.date}</span><span>{money(entry.amount, currency)}</span><button onClick={() => { setEditingId(entry.id); setDate(entry.date); setAmount(String(entry.amount)); }}>수정</button><button onClick={() => { save(entries.filter(e => e.id !== entry.id)); if (editingId === entry.id) { setEditingId(null); setAmount(''); } }} className="text-red-600">삭제</button></div>)}
  </section>;
}
