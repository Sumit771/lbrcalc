import React, { useState, useMemo } from 'react';
import { History } from 'lucide-react';
import { format } from 'date-fns';
import html2pdf from 'html2pdf.js';
import { WorkEntry } from '../../types';
import { cn, formatDateDDMMYY, formatHindiDate } from '../../lib/utils';
import { SummaryCard } from '../Shared/SummaryCard';
import { HistoryEntry } from './HistoryComponents';

interface HistoryTabProps {
  entries: WorkEntry[];
  onDelete: (id: string) => void;
  onExport: () => void;
  onClear: () => void;
  onEdit: (entry: WorkEntry) => void;
  hideHeader?: boolean;
}

export function HistoryTab({ 
  entries, 
  onDelete, 
  onExport, 
  onClear,
  onEdit,
  hideHeader = false
}: HistoryTabProps) {
  const [filter, setFilter] = useState('');

  const filteredEntries = useMemo(() => {
    return entries.filter(e => e.siteName.toLowerCase().includes(filter.toLowerCase()));
  }, [entries, filter]);

  const totals = useMemo(() => ({
    work: filteredEntries.reduce((acc, curr) => acc + curr.totalWorkValue, 0),
    expense: filteredEntries.reduce((acc, curr) => acc + curr.expense, 0),
    profit: filteredEntries.reduce((acc, curr) => acc + curr.netProfit, 0),
  }), [filteredEntries]);

  const exportPDF = () => {
    const element = document.getElementById('history-report-content');
    if (!element) return;

    // Use a temporary clone to remove elements with 'no-print' class
    const wrapper = document.createElement('div');
    wrapper.style.padding = '20px';
    wrapper.style.backgroundColor = '#F0F5FE';
    
    // Add a title header for the PDF
    const header = document.createElement('div');
    header.innerHTML = `
      <div style="margin-bottom: 30px; text-align: center; font-family: sans-serif;">
        <h1 style="margin: 0; color: #1E4BD2;">निर्माण हिसाब रिपोर्ट (History)</h1>
        <p style="margin: 5px 0; color: #64748B; font-weight: bold;">तारीख: ${format(new Date(), 'dd MMMM yyyy, hh:mm a')}</p>
      </div>
    `;
    wrapper.appendChild(header);

    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.no-print').forEach(el => el.remove());
    wrapper.appendChild(clone);

    const opt = {
      margin: 15,
      filename: `history_report_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.pdf`,
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { 
        scale: 2, 
        useCORS: true,
        onclone: (clonedDoc: Document) => {
          const style = clonedDoc.createElement('style');
          style.innerHTML = `
            * { color-scheme: light !important; }
            .bg-blue-600 { background-color: #2563eb !important; }
            .text-blue-600 { color: #2563eb !important; }
            .text-emerald-600 { color: #059669 !important; }
            .bg-[#F8FAFC] { background-color: #f8fafc !important; }
            .border-[#E2E8F0] { border-color: #e2e8f0 !important; }
          `;
          clonedDoc.head.appendChild(style);
        }
      },
      jsPDF: { unit: 'mm' as const, format: 'a4', orientation: 'portrait' as const }
    };

    html2pdf().from(wrapper).set(opt).save();
  };

  return (
    <div className="space-y-8" id="history-report-content">
      {!hideHeader && (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[#E2E8F0] pb-6 gap-4">
            <h2 className="text-2xl font-bold tracking-tight border-l-8 border-[#1E4BD2] pl-4">📋 सेव की गई एंट्रियां</h2>
            <div className="flex flex-wrap gap-3 no-print">
              <div className="relative">
                <input 
                  type="text" 
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="साइट नाम से खोजें..."
                  className="pl-10 pr-4 py-2.5 bg-white border border-[#E2E8F0] rounded-full text-sm font-medium w-64 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
                />
                <History className="w-4 h-4 text-[#94A3B8] absolute left-4 top-3.5" />
              </div>
              <button onClick={onExport} className="flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#E2E8F0] bg-white font-bold text-sm hover:bg-[#F8FAFC] transition-all">📥 CSV</button>
              <button onClick={exportPDF} className="flex items-center gap-2 px-6 py-2.5 rounded-full border border-emerald-100 bg-emerald-50 text-emerald-700 font-bold text-sm hover:bg-emerald-100 transition-all">📄 PDF</button>
              <button onClick={() => window.print()} className="flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#E2E8F0] bg-white font-bold text-sm hover:bg-[#F8FAFC] transition-all">🖨️ प्रिंट</button>
              <button onClick={onClear} className="flex items-center gap-2 px-6 py-2.5 rounded-full border border-rose-100 bg-rose-50 text-rose-600 font-bold text-sm hover:bg-rose-100 transition-all">🗑️ सभी हटाएं</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <SummaryCard label="कुल काम" value={totals.work} color="blue" />
            <SummaryCard label="कुल खर्चा" value={totals.expense} color="rose" />
            <SummaryCard label="नेट लाभ/हानि" value={totals.profit} color="emerald" isProfitLoss />
          </div>
        </>
      )}

      <div className="space-y-6">
        {filteredEntries.length > 0 ? filteredEntries.map((entry) => (
          <HistoryEntry key={entry.id} entry={entry} onDelete={() => onDelete(entry.id)} onEdit={() => onEdit(entry)} />
        )) : (
          <div className="py-24 text-center bg-white/50 rounded-[28px] border-2 border-dashed border-[#E2E8F0]">
            <p className="text-[#94A3B8] font-bold text-lg">अभी तक कोई एंट्री नहीं है।</p>
          </div>
        )}
      </div>

      {entries.length > 0 && (
        <div className="bg-gradient-to-br from-[#1E4BD2] to-[#1E3A8A] p-8 rounded-[28px] text-white shadow-xl shadow-blue-900/10">
          <h3 className="text-xl font-bold mb-6 border-l-4 border-white pl-4">📊 ग्रैंड टोटल</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-1">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">कुल काम</p>
              <p className="text-2xl font-bold">₹{totals.work.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="space-y-1">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">कुल खर्चा</p>
              <p className="text-2xl font-bold">₹{totals.expense.toLocaleString('en-IN')}</p>
            </div>
            <div className="space-y-1 p-4 bg-white/10 rounded-2xl border border-white/10 backdrop-blur-sm">
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{totals.profit >= 0 ? 'नेट बचत' : 'नेट टूट'}</p>
              <p className={cn("text-3xl font-extrabold tracking-tighter", totals.profit >= 0 ? 'text-[#0E9F6E]' : 'text-rose-400')}>
                {totals.profit >= 0 ? '+' : '-'}₹{Math.abs(totals.profit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
