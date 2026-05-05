import React from 'react';

export function ResultPanel({ title, icon, children }: { title: string, icon: string, children: React.ReactNode }) {
  return (
    <div className="bg-white p-6 rounded-[24px] border border-[#EEF2F6]">
      <h4 className="text-sm font-bold text-[#1E4BD2] uppercase tracking-[0.2em] mb-4 border-b-2 border-[#CBD5E1] pb-2 flex items-center gap-2">
        <span>{icon}</span> {title}
      </h4>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export function ResultRow({ label, value, sub }: { label: string, value: number, sub: string }) {
  return (
    <div className="flex justify-between items-start py-2 border-b border-dashed border-[#DEE2E6] last:border-0">
      <div>
        <p className="text-sm font-bold text-[#1E293B]">{label}</p>
        <p className="text-[10px] font-bold text-[#94A3B8] uppercase">{sub}</p>
      </div>
      <span className="font-bold text-[#475569]">₹{value.toFixed(0)}</span>
    </div>
  );
}

export function DetailItem({ label, qty, rate }: { label: string, qty: number, rate: number }) {
  const value = (qty * rate) / 1000;
  return (
    <div className="flex justify-between text-xs font-medium">
      <span className="text-[#64748B]">{label} ({qty} @ ₹{rate})</span>
      <span className="font-bold text-[#1E293B]">₹{value.toFixed(0)}</span>
    </div>
  );
}
