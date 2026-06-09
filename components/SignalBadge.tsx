import { BuySignal, SellSignal } from '@/lib/types';

type Signal = BuySignal | SellSignal;

const STYLES: Record<string, string> = {
  '매수GO(추세)': 'bg-red-50 text-red-600 border-red-200',
  '매수GO(눌림목)': 'bg-red-50 text-red-600 border-red-200',
  '매수GO(급락)': 'bg-red-50 text-red-600 border-red-200',
  '매도준비': 'bg-yellow-50 text-yellow-700 border-yellow-200',
  'SELL(고점-10%)': 'bg-blue-50 text-blue-600 border-blue-200',
  'SELL(단가-10%)': 'bg-blue-50 text-blue-600 border-blue-200',
  'SELL(60일선이탈)': 'bg-blue-50 text-blue-600 border-blue-200',
};

export default function SignalBadge({ signal }: { signal: Signal }) {
  const style = STYLES[signal] ?? 'bg-gray-50 text-gray-600 border-gray-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${style}`}>
      {signal}
    </span>
  );
}
