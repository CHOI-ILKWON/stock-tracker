'use client';
import { useEffect, useMemo, useState } from 'react';
import { StockHolding, Trade } from '@/lib/types';
import { money } from '@/lib/portfolio';

type Account = 'mini' | 'shin';
type Currency = 'USD' | 'KRW';
type Kind = 'deposit' | 'withdraw' | 'exchange' | 'dividend';
type Entry = { id: string; date: string; account: Account; kind: Kind; currency: Currency; amount: number; received?: number; note?: string };
const key = 'portfolioCashLedgerV1';
const accounts: Account[] = ['mini', 'shin'];
const names: Record<Account, string> = { mini: '\uBBF8\uB2C8\uC2A4\uD0C1', shin: '\uC2E0\uD55C\uD22C\uC790' };
const labels: Record<Kind, string> = { dividend: '\uBC30\uB2F9\uAE08', deposit: '\uB0B4 \uB3C8 \uC785\uAE08', withdraw: '\uCD9C\uAE08', exchange: '\uD658\uC804' };
const empty = { mini: { USD: null, KRW: null }, shin: { USD: null, KRW: null } };
type Opening = Record<Account, Record<Currency, number | null>>;
export type CashSummary = { cashKrw: number; openingCashKrw: number; depositsKrw: number; withdrawalsKrw: number; complete: boolean };

export default function CashLedger({ holdings, trades, fx, onSummaryChange }: { holdings: StockHolding[]; trades: Record<string, Trade[]>; fx?: number; onSummaryChange?: (summary: CashSummary) => void }) {
  const [opening, setOpening] = useState<Opening>(empty);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [account, setAccount] = useState<Account>('mini');
  const [kind, setKind] = useState<Kind>('dividend');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [amount, setAmount] = useState('');
  const [received, setReceived] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }));
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => { try { const saved = JSON.parse(localStorage.getItem(key) ?? '{}'); if (saved.opening) setOpening(saved.opening); if (saved.entries) setEntries(saved.entries); } catch { setError('\uC800\uC7A5\uB41C \uD604\uAE08 \uAE30\uB85D\uC744 \uC77D\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.'); } finally { setReady(true); } }, []);
  function save(nextOpening: Opening, nextEntries: Entry[]) {
    try { localStorage.setItem(key, JSON.stringify({ opening: nextOpening, entries: nextEntries })); setOpening(nextOpening); setEntries(nextEntries); setError(''); }
    catch { setError('\uD604\uAE08 \uAE30\uB85D \uC800\uC7A5\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.'); }
  }
  function balance(a: Account, c: Currency) {
    let value = Number(opening[a]?.[c]) || 0;
    for (const e of entries.filter(e => e.account === a)) {
      if (e.kind === 'exchange') value += e.currency === c ? -e.amount : e.received ?? 0;
      else if (e.currency === c) value += (e.kind === 'withdraw' ? -1 : 1) * e.amount;
    }
    for (const h of holdings.filter(h => h.market === 'US' && (h.id.startsWith(a + '_') || h.account === names[a])))
      for (const t of trades[h.id] ?? []) if (!t.historical && h.currency === c)
        value += t.type === 'sell' ? t.amount : -t.amount;
    return value;
  }
  const summary = useMemo<CashSummary>(() => {
    const krw = (value: number, currency: Currency) => currency === 'USD' ? value * (fx ?? 0) : value;
    const complete = ready && !!fx && accounts.every(a =>
      opening[a]?.USD != null && opening[a]?.KRW != null &&
      balance(a, 'USD') >= -0.00001 && balance(a, 'KRW') >= -0.01
    );
    const openingCashKrw = accounts.reduce((n, a) => n + krw(Number(opening[a]?.USD) || 0, 'USD') + (Number(opening[a]?.KRW) || 0), 0);
    const depositsKrw = entries.filter(e => e.kind === 'deposit').reduce((n, e) => n + krw(e.amount, e.currency), 0);
    const withdrawalsKrw = entries.filter(e => e.kind === 'withdraw').reduce((n, e) => n + krw(e.amount, e.currency), 0);
    const cashKrw = accounts.reduce((n, a) => n + krw(balance(a, 'USD'), 'USD') + balance(a, 'KRW'), 0);
    return { cashKrw, openingCashKrw, depositsKrw, withdrawalsKrw, complete };
  }, [opening, entries, holdings, trades, fx, ready]);
  useEffect(() => { onSummaryChange?.(summary); }, [summary, onSummaryChange]);
  function submit() {
    const value = Number(amount), target = Number(received);
    if (!ready || !date || !Number.isFinite(value) || value <= 0 || (kind === 'exchange' && (!Number.isFinite(target) || target <= 0))) return;
    const item: Entry = { id: editing ?? crypto.randomUUID(), account, kind, currency, amount: value, received: kind === 'exchange' ? target : undefined, date, note };
    save(opening, editing ? entries.map(e => e.id === editing ? item : e) : [...entries, item]);
    setAmount(''); setReceived(''); setNote(''); setEditing(null);
  }
  return <section className="bg-white rounded-xl border p-4 space-y-4 text-sm">
    <h3 className="font-semibold">{'\uACC4\uC88C\uBCC4 \uC794\uC5EC \uD604\uAE08'}</h3>
    <p className="text-xs text-gray-500">{'\uC2DC\uC791 \uC794\uACE0\uB97C \uC785\uB825\uD55C \uB4A4 \uBC30\uB2F9\uAE08\u00B7\uD658\uC804\u00B7\uCD94\uAC00 \uC785\uCD9C\uAE08\uACFC \uC774\uD6C4 \uB9E4\uB9E4\uB97C \uBC18\uC601\uD569\uB2C8\uB2E4. \uC2A4\uD06C\uB9B0\uC0F7\uC758 \uACFC\uAC70 \uAC70\uB798\uB294 \uC911\uBCF5 \uC801\uC6A9\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.'}</p>
    {accounts.map(a => <div key={a} className="border rounded-lg p-3 space-y-2">
      <strong>{names[a]}</strong>
      <div className="flex flex-wrap gap-2">{(['USD','KRW'] as Currency[]).map(c => <label key={c} className="text-xs">{'\uC2DC\uC791 \uC794\uACE0'} {c} <input type="number" step="any" placeholder="?" className="border rounded p-1 w-28 ml-1" value={opening[a]?.[c] ?? ''} onChange={e => save({ ...opening, [a]: { ...opening[a], [c]: e.target.value === '' ? null : Number(e.target.value) } }, entries)} /></label>)}</div>
      <p>USD {opening[a]?.USD == null ? '\uC2DC\uC791 \uC794\uACE0 \uBBF8\uC785\uB825' : money(balance(a,'USD'),'USD')} {opening[a]?.USD != null && fx ? `\u2248 ${money(balance(a,'USD') * fx)}` : ''} / KRW {opening[a]?.KRW == null ? '\uC2DC\uC791 \uC794\uACE0 \uBBF8\uC785\uB825' : money(balance(a,'KRW'))}</p>
      <p className="text-xs text-gray-500">{'\uD604\uAE08 \uD569\uACC4'} {opening[a]?.USD != null && opening[a]?.KRW != null && fx ? money(balance(a,'USD') * fx + balance(a,'KRW')) : '\uC2DC\uC791 \uC794\uACE0\u00B7\uD658\uC728 \uD655\uC778 \uD6C4 \uD45C\uC2DC'}</p>
    </div>)}
    <form onSubmit={e => { e.preventDefault(); submit(); }} className="flex flex-wrap gap-2 items-center">
      <select aria-label="Account" value={account} onChange={e=>setAccount(e.target.value as Account)} className="border rounded p-2">{accounts.map(a=><option key={a} value={a}>{names[a]}</option>)}</select>
      <select aria-label="Type" value={kind} onChange={e=>setKind(e.target.value as Kind)} className="border rounded p-2">{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      <input aria-label="Date" type="date" value={date} onChange={e=>setDate(e.target.value)} className="border rounded p-2" required />
      <select aria-label="Currency" value={currency} onChange={e=>setCurrency(e.target.value as Currency)} className="border rounded p-2"><option>USD</option><option>KRW</option></select>
      <input aria-label="Amount" type="number" min="0.000001" step="any" placeholder="Amount" value={amount} onChange={e=>setAmount(e.target.value)} className="border rounded p-2 w-28" required />
      {kind === 'exchange' && <input aria-label="Received" type="number" min="0.000001" step="any" placeholder={currency === 'USD' ? 'Received KRW' : 'Received USD'} value={received} onChange={e=>setReceived(e.target.value)} className="border rounded p-2 w-36" required />}
      <input aria-label="Memo" placeholder="Memo" value={note} onChange={e=>setNote(e.target.value)} className="border rounded p-2 w-28" />
      <button disabled={!ready} className="bg-gray-900 text-white rounded p-2">{editing ? '\uC218\uC815 \uC800\uC7A5' : '\uAE30\uB85D \uCD94\uAC00'}</button>
    </form>
    {kind === 'exchange' && Number(amount) > 0 && Number(received) > 0 && <p>{'\uC801\uC6A9 \uD658\uC728'} {currency === 'USD' ? (Number(received)/Number(amount)).toFixed(2) : (Number(amount)/Number(received)).toFixed(2)} KRW/USD</p>}
    {error && <p role="alert" className="text-red-600">{error}</p>}
    {[...entries].sort((a,b)=>b.date.localeCompare(a.date)).map(e=><div key={e.id} className="flex flex-wrap gap-2 justify-between border-t pt-2"><span>{e.date} {names[e.account]} {labels[e.kind]} {money(e.amount,e.currency)}{e.received != null && ` \u2192 ${money(e.received,e.currency === 'USD' ? 'KRW' : 'USD')}`} {e.note}</span><div className="flex gap-3"><button type="button" onClick={()=>{setEditing(e.id);setAccount(e.account);setKind(e.kind);setCurrency(e.currency);setAmount(String(e.amount));setReceived(String(e.received ?? ''));setDate(e.date);setNote(e.note ?? '')}}>{'\uC218\uC815'}</button><button type="button" className="text-red-600" onClick={()=>save(opening,entries.filter(x=>x.id!==e.id))}>{'\uC0AD\uC81C'}</button></div></div>)}
  </section>;
}
