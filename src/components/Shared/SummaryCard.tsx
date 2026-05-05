import React from 'react';
import { cn } from '../../lib/utils';

interface SummaryCardProps {
  label: string;
  value: number;
  color: string;
  isProfitLoss?: boolean;
}

export function SummaryCard({ label, value, color, isProfitLoss = false }: SummaryCardProps) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 border-blue-100 text-[#1E4BD2]",
    rose: "bg-rose-50 border-rose-100 text-rose-600",
    emerald: "bg-emerald-50 border-emerald-100 text-[#0E9F6E]",
  };

  return (
    <div className="bg-white p-6 rounded-[24px] border border-[#E2E8F0] shadow-sm">
      <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest mb-2">{label}</p>
      <div className={cn("text-2xl font-black tracking-tight", isProfitLoss ? (value >= 0 ? 'text-[#0E9F6E]' : 'text-rose-600') : colors[color].split(' ').pop())}>
        {isProfitLoss && value >= 0 ? '+' : ''}₹{Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
      </div>
    </div>
  );
}
