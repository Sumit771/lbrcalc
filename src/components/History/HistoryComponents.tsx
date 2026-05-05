import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Pencil, Trash2, ChevronRight } from 'lucide-react';
import { WorkEntry } from '../../types';
import { cn, formatDateDDMMYY, formatHindiDate } from '../../lib/utils';
import { DetailItem } from '../Calculator/CalculatorComponents';

interface HistoryEntryProps {
  entry: WorkEntry;
  onDelete: () => void;
  onEdit: () => void;
}

export const HistoryEntry: React.FC<HistoryEntryProps> = ({ entry, onDelete, onEdit }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-sm hover:shadow-md transition-all overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between p-6 gap-6">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex flex-col">
              <span className="px-3 py-1 bg-blue-600 text-white rounded-full text-[10px] font-extrabold uppercase w-fit mb-1">📅 {formatDateDDMMYY(entry.date)}</span>
              <span className="px-3 py-1 bg-[#F1F5F9] text-[#64748B] rounded-full text-[10px] font-extrabold uppercase w-fit">{formatHindiDate(entry.date)}</span>
            </div>
            <h4 className="text-lg font-bold tracking-tight text-[#1E293B]">{entry.siteName}</h4>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-[10px] font-bold text-[#94A3B8] uppercase">
            <span>ईंट: <span className="text-[#475569]">₹{(entry.oldBricks.quantity * entry.oldBricks.rate / 1000 + entry.newBricks.quantity * entry.newBricks.rate / 1000).toFixed(0)}</span> ({entry.oldBricks.quantity + entry.newBricks.quantity})</span>
            {entry.tileWork.enabled && <span>टाइल: <span className="text-[#475569]">₹{(entry.tileWork.oldTiles.quantity * entry.tileWork.oldTiles.rate / 1000 + entry.tileWork.newTiles.quantity * entry.tileWork.newTiles.rate / 1000).toFixed(0)}</span> ({entry.tileWork.oldTiles.quantity + entry.tileWork.newTiles.quantity})</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-8 md:gap-12">
          <div className="text-right">
            <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest mb-1">कुल काम / खर्चा</p>
            <p className="text-sm font-bold text-[#1E293B]">
              <span className="text-[#1E4BD2]">₹{entry.totalWorkValue.toLocaleString()}</span>
              <span className="mx-2 text-[#CBD5E1]">/</span>
              <span className="text-rose-500">₹{entry.expense.toLocaleString()}</span>
            </p>
          </div>
          <div className="text-right min-w-[100px]">
            <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest mb-1">{entry.netProfit >= 0 ? 'बचत' : 'टूट'}</p>
            <p className={cn("text-xl font-black tracking-tighter", entry.netProfit >= 0 ? 'text-[#0E9F6E]' : 'text-rose-600')}>
              {entry.netProfit >= 0 ? '+' : '-'}₹{Math.abs(entry.netProfit).toFixed(2)}
            </p>
          </div>
          <div className="flex gap-2 print:hidden no-print">
            <button onClick={onEdit} className="p-2 rounded-xl border border-blue-100 text-blue-500 hover:bg-blue-50">
              <Pencil className="w-4 h-4" />
            </button>
            <button onClick={() => setIsExpanded(!isExpanded)} className="p-2 rounded-xl border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]">
              <ChevronRight className={cn("w-4 h-4 transition-transform", isExpanded ? "rotate-90" : "")} />
            </button>
            <button onClick={onDelete} className="p-2 rounded-xl border border-rose-100 text-rose-400 hover:bg-rose-50">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden bg-[#F8FAFC] border-t border-[#E2E8F0]">
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#1E4BD2] uppercase tracking-[0.1em] border-b border-[#E2E8F0] pb-1">ईंट कार्य विवरण</p>
                <DetailItem label="पुरानी ईंटें" qty={entry.oldBricks.quantity} rate={entry.oldBricks.rate} />
                <DetailItem label="नयी ईंटें" qty={entry.newBricks.quantity} rate={entry.newBricks.rate} />
              </div>
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#1E4BD2] uppercase tracking-[0.1em] border-b border-[#E2E8F0] pb-1">टाइल कार्य विवरण</p>
                {entry.tileWork.enabled ? (
                  <>
                    <DetailItem label="पुरानी टाइल" qty={entry.tileWork.oldTiles.quantity} rate={entry.tileWork.oldTiles.rate} />
                    <DetailItem label="नयी टाइल" qty={entry.tileWork.newTiles.quantity} rate={entry.tileWork.newTiles.rate} />
                  </>
                ) : (
                  <p className="text-xs italic text-[#94A3B8]">टाइल्स का काम शामिल नहीं है।</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
