'use client';

import { useState } from 'react';

const FORMAT = 'stock-tracker-local-backup';
const VERSION = 1;
const KEYS = [
  'stockHoldings', 'stockTrades', 'stockHighPrices', 'usPersonalBasisV1',
  'portfolioCashLedgerV1', 'portfolioSnapshotV1',
  'miniHoldingsSnapshot20261205', 'shinHoldingsSnapshot20261205',
  'miniCashSnapshot20261205', 'shinCashSnapshot20261205',
  'brokerTradeSeed20261218', 'brokerCashSeed20261218',
  'shinCashSnapshot20261218', 'shinGeneralSeed20261218',
];

type Backup = {
  format: typeof FORMAT;
  version: number;
  exportedAt: string;
  records: Record<string, string>;
};

function transferableKeys() {
  return Array.from(new Set([...KEYS, ...Object.keys(localStorage).filter(k => k.startsWith('dividends:'))]));
}

function snapshot() {
  return Object.fromEntries(transferableKeys()
    .map(key => [key, localStorage.getItem(key)] as const)
    .filter((entry): entry is readonly [string, string] => entry[1] !== null));
}

function validate(value: unknown): Backup {
  if (!value || typeof value !== 'object') throw new Error('백업 파일 형식이 맞지 않습니다.');
  const backup = value as Backup;
  if (backup.format !== FORMAT || backup.version !== VERSION ||
    !backup.records || typeof backup.records !== 'object' || Array.isArray(backup.records)) {
    throw new Error('이 주식 트래커에서 내보낸 백업 파일을 선택해 주세요.');
  }
  const allowed = new Set(KEYS);
  if (!Object.entries(backup.records).every(([key, raw]) =>
    (allowed.has(key) || /^dividends:[a-zA-Z0-9_-]+$/.test(key)) && typeof raw === 'string')) {
    throw new Error('백업 파일에 알 수 없는 항목이 있습니다.');
  }
  if (!backup.records.stockHoldings || !backup.records.stockTrades) {
    throw new Error('보유 종목 또는 거래 기록이 없는 백업입니다.');
  }
  try {
    const holdings = JSON.parse(backup.records.stockHoldings);
    const trades = JSON.parse(backup.records.stockTrades);
    if (!Array.isArray(holdings) || !holdings.every(h => h && typeof h.id === 'string' &&
      typeof h.symbol === 'string' && Number.isFinite(h.shares) && Number.isFinite(h.totalCost)) ||
      !trades || typeof trades !== 'object' || Array.isArray(trades) ||
      !Object.values(trades).every(list => Array.isArray(list))) throw new Error();
    if (backup.records.portfolioCashLedgerV1) {
      const cash = JSON.parse(backup.records.portfolioCashLedgerV1);
      if (!cash || typeof cash !== 'object' || !Array.isArray(cash.entries)) throw new Error();
    }
    if (backup.records.usPersonalBasisV1) {
      const basis = JSON.parse(backup.records.usPersonalBasisV1);
      if (!basis || typeof basis !== 'object' || Array.isArray(basis)) throw new Error();
    }
  } catch {
    throw new Error('백업 내용이 손상되어 복원할 수 없습니다.');
  }
  return backup;
}

export default function PortfolioTransfer() {
  const [open, setOpen] = useState(false);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');

  function exportData() {
    try {
      const data: Backup = { format: FORMAT, version: VERSION,
        exportedAt: new Date().toISOString(), records: snapshot() };
      if (!data.records.stockHoldings) throw new Error('저장된 종목을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `stock-tracker-backup-${new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '백업을 만들지 못했습니다.'); }
  }

  async function selectFile(file?: File) {
    setBackup(null); setFileName(''); setError('');
    if (!file) return;
    if (file.size > 2_000_000) { setError('백업 파일이 너무 큽니다.'); return; }
    try {
      const parsed = validate(JSON.parse(await file.text()));
      setBackup(parsed); setFileName(file.name);
    } catch (cause) { setError(cause instanceof Error ? cause.message : '파일을 읽지 못했습니다.'); }
  }

  function restore() {
    if (!backup) return;
    const before = snapshot();
    const keys = new Set([...transferableKeys(), ...Object.keys(backup.records)]);
    try {
      for (const key of Array.from(keys)) localStorage.removeItem(key);
      for (const [key, value] of Object.entries(backup.records)) localStorage.setItem(key, value);
      window.location.reload();
    } catch {
      try {
        for (const key of Array.from(keys)) localStorage.removeItem(key);
        for (const [key, value] of Object.entries(before)) localStorage.setItem(key, value);
      } catch { /* Browser storage may be unavailable. */ }
      setError('복원에 실패했습니다. 브라우저 저장 공간을 확인해 주세요.');
    }
  }

  return <>
    <button type="button" onClick={() => setOpen(true)}
      className="px-3 py-1.5 border border-gray-200 bg-white text-gray-700 text-sm rounded-lg whitespace-nowrap">
      기기 변경
    </button>
    {open && <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-label="기기 간 기록 옮기기"
        className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 text-sm shadow-xl">
        <div className="flex justify-between items-center">
          <h2 className="font-bold text-base">기기 간 기록 옮기기</h2>
          <button type="button" aria-label="닫기" onClick={() => setOpen(false)} className="text-xl">×</button>
        </div>
        <p className="text-gray-600">종목은 사이트에서 표시되지만 직접 입력한 투자원금·매매·배당·현금 기록은 각 기기의 브라우저에 저장됩니다.</p>
        <div className="rounded-lg bg-gray-50 p-3 space-y-2">
          <strong>① 기존 아이폰에서</strong>
          <p>이 사이트를 기록을 입력하던 브라우저로 열고 백업 파일을 저장하세요.</p>
          <button type="button" onClick={exportData} className="rounded-lg bg-gray-900 text-white px-3 py-2">기록 내보내기 (.json)</button>
        </div>
        <div className="rounded-lg bg-gray-50 p-3 space-y-2">
          <strong>② 새 안드로이드에서</strong>
          <p>백업 파일을 옮긴 뒤 아래에서 선택하세요. 복원하면 이 기기의 기존 기록은 백업 내용으로 교체됩니다.</p>
          <input aria-label="백업 파일 선택" type="file" accept=".json,application/json"
            onChange={e => { void selectFile(e.target.files?.[0]); }} className="block w-full text-xs" />
          {backup && <p className="text-gray-700">{fileName} · 종목 {JSON.parse(backup.records.stockHoldings).length}개 · {new Date(backup.exportedAt).toLocaleString('ko-KR')} 백업</p>}
          {backup && <button type="button" onClick={restore} className="rounded-lg bg-blue-600 text-white px-3 py-2">이 기기에 기록 복원</button>}
        </div>
        <p className="text-xs text-gray-500">파일에는 개인 금융 기록이 들어 있습니다. 본인 기기 간에만 옮기고, 공개 링크나 채팅방에 올리지 마세요. 이후 두 기기의 변경 사항은 자동 동기화되지 않습니다.</p>
        {error && <p role="alert" className="text-red-600">{error}</p>}
      </section>
    </div>}
  </>;
}

