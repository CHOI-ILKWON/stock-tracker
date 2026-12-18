'use client';
import { useEffect, useMemo, useState } from 'react';
import { StockHolding, Trade } from '@/lib/types';
import { money } from '@/lib/portfolio';
import { removeDividendFormData } from '@/lib/remove-dividend-form-data';
import { applyShinCashSnapshot } from '@/lib/shin-broker-update';
import { applyMiniCashSnapshot } from '@/lib/mini-broker-update';
import brokerCash from '@/lib/new-cash-entries.json';

type Account = 'mini' | 'shin';
type Currency = 'USD' | 'KRW';
type Kind = 'deposit' | 'withdraw' | 'exchange' | 'dividend' | 'interest';
export type CashEntry = { id: string; date: string; account: Account; kind: Kind; currency: Currency; amount: number; stockId?: string; sourceDividendId?: string; received?: number; note?: string; targetId?: string; purchaseKrw?: number; remainder?: number; historical?: boolean };
type Entry = CashEntry;
const key = 'portfolioCashLedgerV1';
const accounts: Account[] = ['mini', 'shin'];
const names: Record<Account, string> = { mini: '\uBBF8\uB2C8\uC2A4\uD0C1', shin: '\uC2E0\uD55C\uD22C\uC790' };
const labels: Record<Kind, string> = { dividend: '\uBC30\uB2F9\uAE08', deposit: '\uB0B4 \uB3C8 \uC785\uAE08', withdraw: '\uCD9C\uAE08', exchange: '\uD658\uC804', interest: '\uC608\uD0C1\uAE08 \uC774\uC6A9\uB8CC' };
const empty = { mini: { USD: null, KRW: null }, shin: { USD: null, KRW: null } };
type Opening = Record<Account, Record<Currency, number | null>>;
export type CashSummary = { cashKrw: number; openingCashKrw: number; depositsKrw: number; withdrawalsKrw: number; complete: boolean };

export default function CashLedger({ holdings, trades, fx, onSummaryChange, onEntriesChange }: { holdings: StockHolding[]; trades: Record<string, Trade[]>; fx?: number; onSummaryChange?: (summary: CashSummary) => void; onEntriesChange?: (entries: CashEntry[]) => void }) {
  const [opening, setOpening] = useState<Opening>(empty);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [account, setAccount] = useState<Account>('mini');
  const [kind, setKind] = useState<Kind>('dividend');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [amount, setAmount] = useState('');
  const [received, setReceived] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }));
  const [note, setNote] = useState('');
  const [stockId, setStockId] = useState('');
  const [sourceDividendId, setSourceDividendId] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => { try {
    removeDividendFormData(); applyShinCashSnapshot(); applyMiniCashSnapshot();
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const existing: Entry[] = Array.isArray(saved.entries) ? saved.entries : [];
    const added = localStorage.getItem('brokerCashSeed20261218') ? [] : (brokerCash as Entry[]).filter(item => !existing.some(e =>
      e.id === item.id || (e.date === item.date && e.account === item.account &&
        e.kind === item.kind && e.currency === item.currency &&
        Math.abs(e.amount - item.amount) < 0.00001 && e.stockId === item.stockId)));
    const merged = [...existing, ...added];
    const snapshot = localStorage.getItem('shinCashSnapshot20261218')
      ? saved
      : { ...saved, opening: { ...saved.opening,
          shin: { ...saved.opening?.shin, USD: 0.07, KRW: 452 } } };
    localStorage.setItem(key, JSON.stringify({ ...snapshot, entries: merged }));
    localStorage.setItem('brokerCashSeed20261218', '1');
    localStorage.setItem('shinCashSnapshot20261218', '1');
    if (snapshot.opening) setOpening(snapshot.opening);
    setEntries(merged);
  } catch { setError('\uC800\uC7A5\uB41C \uD604\uAE08 \uAE30\uB85D\uC744 \uC77D\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.'); } finally { setReady(true); } }, []);
  useEffect(() => {
    const reload = () => { try { const saved = JSON.parse(localStorage.getItem(key) ?? '{}'); if (saved.entries) setEntries(saved.entries); } catch {} };
    window.addEventListener('portfolioCashLedgerChanged', reload);
    return () => window.removeEventListener('portfolioCashLedgerChanged', reload);
  }, []);
  function save(nextOpening: Opening, nextEntries: Entry[]) {
    try { localStorage.setItem(key, JSON.stringify({ opening: nextOpening, entries: nextEntries })); setOpening(nextOpening); setEntries(nextEntries); setError(''); }
    catch { setError('\uD604\uAE08 \uAE30\uB85D \uC800\uC7A5\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.'); }
  }
  function balance(a: Account, c: Currency) {
    let value = Number(opening[a]?.[c]) || 0;
    for (const e of entries.filter(e => e.account === a && !e.historical &&
      (a !== 'shin' || e.date > '2026-12-18'))) {
      if (e.kind === 'exchange') value += e.currency === c ? -e.amount : e.received ?? 0;
      else if (e.currency === c) value += (e.kind === 'withdraw' ? -1 : 1) * e.amount;
    }
    for (const h of holdings.filter(h => h.market === 'US' && (h.id.startsWith(a + '_') || h.account === names[a])))
      for (const t of trades[h.id] ?? []) if (!t.historical && h.currency === c &&
        (a !== 'shin' || t.date > '2026-12-18'))
        value += t.type === 'sell' ? t.amount : -t.amount;
    return value;
  }
  const changeSinceStart = (a: Account, c: Currency) => balance(a, c) - (Number(opening[a]?.[c]) || 0);
  const summary = useMemo<CashSummary>(() => {
    const krw = (value: number, currency: Currency) => currency === 'USD' ? value * (fx ?? 0) : value;
    const complete = ready && !!fx && accounts.every(a =>
      opening[a]?.USD != null && opening[a]?.KRW != null &&
      balance(a, 'USD') >= -0.00001 && balance(a, 'KRW') >= -0.01
    );
    const openingCashKrw = accounts.reduce((n, a) => n + krw(Number(opening[a]?.USD) || 0, 'USD') + (Number(opening[a]?.KRW) || 0), 0);
    const depositsKrw = entries.filter(e => e.kind === 'deposit' && !e.historical).reduce((n, e) => n + krw(e.amount, e.currency), 0);
    const withdrawalsKrw = entries.filter(e => e.kind === 'withdraw' && !e.historical).reduce((n, e) => n + krw(e.amount, e.currency), 0);
    const cashKrw = accounts.reduce((n, a) => n + krw(balance(a, 'USD'), 'USD') + balance(a, 'KRW'), 0);
    return { cashKrw, openingCashKrw, depositsKrw, withdrawalsKrw, complete };
  }, [opening, entries, holdings, trades, fx, ready]);
  useEffect(() => { onSummaryChange?.(summary); }, [summary, onSummaryChange]);
  useEffect(() => { if (ready) onEntriesChange?.(entries); }, [entries, ready, onEntriesChange]);
  const accountHoldings = holdings.filter(h => h.market === 'US' && (h.id.startsWith(account + '_') || h.account === names[account]));
  const stockName = (id?: string) => holdings.find(h => h.id === id)?.name ?? (id ? '삭제된 종목' : '종목 미지정');
  function submit() {
    const value = Number(amount), target = Number(received);
    if (!ready || !date || !Number.isFinite(value) || value <= 0 || (kind === 'dividend' && !stockId) || (kind === 'exchange' && (!Number.isFinite(target) || target <= 0))) return;
    const item: Entry = { id: editing ?? crypto.randomUUID(), account, kind, currency, amount: value, stockId: kind === 'dividend' ? stockId : undefined, sourceDividendId: kind === 'exchange' ? sourceDividendId || undefined : undefined, received: kind === 'exchange' ? target : undefined, date, note };
    save(opening, editing ? entries.map(e => e.id === editing ? item : e) : [...entries, item]);
    setAmount(''); setReceived(''); setNote(''); setStockId(''); setSourceDividendId(''); setEditing(null);
  }
  return <details className="bg-white rounded-xl border p-4 text-sm"><summary className="cursor-pointer font-semibold">상세 현금 기록 {ready && <span className="float-right font-normal text-gray-500">{opening.mini?.KRW != null && `미니 ${money(balance('mini','KRW'))} · `}{opening.shin?.USD != null && `신한 ${money(balance('shin','USD'),'USD')}`}</span>}</summary><div className="space-y-4 pt-4">
    <h3 className="font-semibold">{'\uACC4\uC88C\uBCC4 \uC794\uC5EC \uD604\uAE08'}</h3>
    <p className="text-xs text-gray-600">신한 현금은 12월 18일 확인 잔액 452원·0.07 USD부터 계산합니다. 그 이전 거래는 기록으로만 보존합니다.</p>
    <p className="text-xs text-gray-500">{'\uC2DC\uC791 \uC794\uACE0\uB97C \uC785\uB825\uD55C \uB4A4 \uBC30\uB2F9\uAE08\u00B7\uD658\uC804\u00B7\uCD94\uAC00 \uC785\uCD9C\uAE08\uACFC \uC774\uD6C4 \uB9E4\uB9E4\uB97C \uBC18\uC601\uD569\uB2C8\uB2E4. \uC2A4\uD06C\uB9B0\uC0F7\uC758 \uACFC\uAC70 \uAC70\uB798\uB294 \uC911\uBCF5 \uC801\uC6A9\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.'}</p>
    {accounts.map(a => <div key={a} className="border rounded-lg p-3 space-y-2">
      <strong>{names[a]}</strong>
      <div className="text-xs text-gray-700">기록 이후 현금 증감: USD {money(changeSinceStart(a,'USD'),'USD')} · KRW {money(changeSinceStart(a,'KRW'))}</div>
      <div className="flex flex-wrap gap-2">{(['USD','KRW'] as Currency[]).map(c => <label key={c} className="text-xs">{'\uC2DC\uC791 \uC794\uACE0'} {c} <input type="number" step="any" placeholder="?" className="border rounded p-1 w-28 ml-1" value={opening[a]?.[c] ?? ''} onChange={e => save({ ...opening, [a]: { ...opening[a], [c]: e.target.value === '' ? null : Number(e.target.value) } }, entries)} /></label>)}</div>
      <p>USD {opening[a]?.USD == null ? '\uC2DC\uC791 \uC794\uACE0 \uBBF8\uC785\uB825' : money(balance(a,'USD'),'USD')} {opening[a]?.USD != null && fx ? `\u2248 ${money(balance(a,'USD') * fx)}` : ''} / KRW {opening[a]?.KRW == null ? '\uC2DC\uC791 \uC794\uACE0 \uBBF8\uC785\uB825' : money(balance(a,'KRW'))}</p>
      <p className="text-xs text-gray-500">{'\uD604\uAE08 \uD569\uACC4'} {opening[a]?.USD != null && opening[a]?.KRW != null && fx ? money(balance(a,'USD') * fx + balance(a,'KRW')) : '\uC2DC\uC791 \uC794\uACE0\u00B7\uD658\uC728 \uD655\uC778 \uD6C4 \uD45C\uC2DC'}</p>
    </div>)}
    <form onSubmit={e => { e.preventDefault(); submit(); }} className="flex flex-wrap gap-2 items-center">
      <select aria-label="Account" value={account} onChange={e=>{setAccount(e.target.value as Account);setStockId('')}} className="border rounded p-2">{accounts.map(a=><option key={a} value={a}>{names[a]}</option>)}</select>
      <select aria-label="Type" value={kind} onChange={e=>setKind(e.target.value as Kind)} className="border rounded p-2">{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      {kind === 'dividend' && <select aria-label="배당 지급 종목" value={stockId} required onChange={e => setStockId(e.target.value)} className="border rounded p-2"><option value="">배당 지급 종목 선택</option>{accountHoldings.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}</select>}
      <input aria-label="Date" type="date" value={date} onChange={e=>setDate(e.target.value)} className="border rounded p-2" required />
      <select aria-label="Currency" value={currency} onChange={e=>setCurrency(e.target.value as Currency)} className="border rounded p-2"><option>USD</option><option>KRW</option></select>
      {kind === 'exchange' && currency === 'USD' && <select aria-label="환전할 배당금 출처" value={sourceDividendId} onChange={e => setSourceDividendId(e.target.value)} className="border rounded p-2"><option value="">배당금 출처 (선택)</option>{entries.filter(e => e.kind === 'dividend' && !e.historical && e.account === account && e.currency === 'USD' && e.date <= date).map(e => <option key={e.id} value={e.id}>{e.date} {stockName(e.stockId)} {money(e.amount, 'USD')}</option>)}</select>}
      <input aria-label="Amount" type="number" min="0.000001" step="any" placeholder="Amount" value={amount} onChange={e=>setAmount(e.target.value)} className="border rounded p-2 w-28" required />
      {kind === 'exchange' && <input aria-label="Received" type="number" min="0.000001" step="any" placeholder={currency === 'USD' ? 'Received KRW' : 'Received USD'} value={received} onChange={e=>setReceived(e.target.value)} className="border rounded p-2 w-36" required />}
      <input aria-label="Memo" placeholder="Memo" value={note} onChange={e=>setNote(e.target.value)} className="border rounded p-2 w-28" />
      <button disabled={!ready} className="bg-gray-900 text-white rounded p-2">{editing ? '\uC218\uC815 \uC800\uC7A5' : '\uAE30\uB85D \uCD94\uAC00'}</button>
    </form>
    {kind === 'exchange' && Number(amount) > 0 && Number(received) > 0 && <p>{'\uC801\uC6A9 \uD658\uC728'} {currency === 'USD' ? (Number(received)/Number(amount)).toFixed(2) : (Number(amount)/Number(received)).toFixed(2)} KRW/USD</p>}
    {error && <p role="alert" className="text-red-600">{error}</p>}
    <p className="text-xs text-gray-500">세후 받은 배당금을 기록하세요. 재투자할 종목 탭에서 ‘매수 기록’ → ‘배당 재투자’를 선택하면 현금에서 매수금이 차감됩니다. 미니스탁은 먼저 USD → KRW 환전을 기록하세요.</p>
    {[...entries].filter(e => !e.targetId && !entries.some(d => d.targetId && d.id === e.sourceDividendId)).sort((a,b)=>b.date.localeCompare(a.date)).map(e=><div key={e.id} className="flex flex-wrap gap-2 justify-between border-t pt-2"><span>{e.date} {names[e.account]} {labels[e.kind]}{e.kind === 'dividend' ? ` · ${stockName(e.stockId)}` : ''}{e.sourceDividendId ? ` · ${stockName(entries.find(d => d.id === e.sourceDividendId)?.stockId)} 배당` : ''} {money(e.amount,e.currency)}{e.received != null && ` \u2192 ${money(e.received,e.currency === 'USD' ? 'KRW' : 'USD')} (적용 환율 ${e.currency === 'USD' ? (e.received / e.amount).toFixed(2) : (e.amount / e.received).toFixed(2)})`} {e.note}</span>{!e.historical && <div className="flex gap-3"><button type="button" onClick={()=>{setEditing(e.id);setAccount(e.account);setKind(e.kind);setStockId(e.stockId ?? '');setSourceDividendId(e.sourceDividendId ?? '');setCurrency(e.currency);setAmount(String(e.amount));setReceived(String(e.received ?? ''));setDate(e.date);setNote(e.note ?? '')}}>{'\uC218\uC815'}</button><button type="button" className="text-red-600" onClick={()=>save(opening,entries.filter(x=>x.id!==e.id))}>{'\uC0AD\uC81C'}</button></div>}</div>)}
    {entries.some(e => e.kind === 'dividend' && !e.targetId) && <div className="border-t pt-3 space-y-2">
      <h4 className="font-semibold">배당금 사용 내역</h4>
      {entries.filter(e => e.kind === 'dividend' && !e.targetId).sort((a,b) => b.date.localeCompare(a.date)).map(dividend => {
        const conversions = entries.filter(e => e.kind === 'exchange' && e.sourceDividendId === dividend.id);
        const buys = holdings.flatMap(h => (trades[h.id] ?? []).filter(t => !t.historical && t.type === 'buy' && t.dividendSourceId === dividend.id).map(t => ({ holding: h, trade: t })));
        return <div key={dividend.id} className="rounded-lg border p-2 text-xs">
          <div className="font-medium">{dividend.date} {stockName(dividend.stockId)} · 세후 {money(dividend.amount, dividend.currency)}</div>
          {conversions.map(e => <div key={e.id} className="text-gray-600">환전 {money(e.amount,e.currency)} → {money(e.received ?? 0, e.currency === 'USD' ? 'KRW' : 'USD')} · {e.currency === 'USD' ? ((e.received ?? 0) / e.amount).toFixed(2) : (e.amount / (e.received ?? 1)).toFixed(2)}원/USD</div>)}
          {buys.map(({holding,trade}) => <div key={trade.id} className="text-gray-600">재투자 {trade.date} {holding.name} {money(trade.amount, holding.currency ?? 'KRW')}</div>)}
          {!conversions.length && !buys.length && <div className="text-gray-400">연결된 환전·재투자 기록 없음</div>}
        </div>;
      })}
    </div>}
  </div></details>;
}