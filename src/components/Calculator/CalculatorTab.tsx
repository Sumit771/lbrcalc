import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar as CalendarIcon, 
  Building2, 
  CreditCard, 
  Trash2,
} from 'lucide-react';
import { format, addDays } from 'date-fns';
import { WorkEntry, AppSettings } from '../../types';
import { cn, calculateEntry, formatHindiDate } from '../../lib/utils';
import { ResultPanel, ResultRow } from './CalculatorComponents';

interface CalculatorTabProps {
  onSave: (entry: WorkEntry) => void;
  suggestions: string[];
  settings: AppSettings;
  setSettings: (s: AppSettings) => void;
  editData?: WorkEntry | null;
  onCancelEdit?: () => void;
  entries: WorkEntry[];
}

export function CalculatorTab({ 
  onSave, 
  suggestions, 
  settings, 
  setSettings,
  editData,
  onCancelEdit,
  entries
}: CalculatorTabProps) {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [siteName, setSiteName] = useState('');
  const [oldQty, setOldQty] = useState<string>('');
  const [oldRate, setOldRate] = useState<string>(settings.defaultOldBrickRate.toString() || '');
  const [newQty, setNewQty] = useState<string>('');
  const [newRate, setNewRate] = useState<string>(settings.defaultNewBrickRate.toString() || '');
  const [tileEnabled, setTileEnabled] = useState(false);
  const [tileOldQty, setTileOldQty] = useState<string>('');
  const [tileOldRate, setTileOldRate] = useState<string>(settings.defaultOldTileRate.toString() || '');
  const [tileNewQty, setTileNewQty] = useState<string>('');
  const [tileNewRate, setTileNewRate] = useState<string>(settings.defaultNewTileRate.toString() || '');
  const [expense, setExpense] = useState<string>('');
  const [showResults, setShowResults] = useState(false);

  // Pre-populate when editing
  useEffect(() => {
    if (editData) {
      setDate(editData.date);
      setSiteName(editData.siteName);
      setOldQty(editData.oldBricks.quantity.toString());
      setOldRate(editData.oldBricks.rate.toString());
      setNewQty(editData.newBricks.quantity.toString());
      setNewRate(editData.newBricks.rate.toString());
      setTileEnabled(editData.tileWork.enabled);
      setTileOldQty(editData.tileWork.oldTiles.quantity.toString());
      setTileOldRate(editData.tileWork.oldTiles.rate.toString());
      setTileNewQty(editData.tileWork.newTiles.quantity.toString());
      setTileNewRate(editData.tileWork.newTiles.rate.toString());
      setExpense(editData.expense.toString());
      setShowResults(false);
    }
  }, [editData]);

  // Auto-suggest next date based on site selection
  useEffect(() => {
    if (!editData && siteName) {
      const siteEntries = entries
        .filter(e => e.siteName.toLowerCase() === siteName.toLowerCase())
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      if (siteEntries.length > 0) {
        const lastDate = new Date(siteEntries[0].date);
        const nextDate = addDays(lastDate, 1);
        setDate(format(nextDate, 'yyyy-MM-dd'));
      }
    }
  }, [siteName, entries, editData]);

  const results = useMemo(() => {
    return calculateEntry(
      { quantity: Number(oldQty) || 0, rate: Number(oldRate) || 0 },
      { quantity: Number(newQty) || 0, rate: Number(newRate) || 0 },
      { 
        enabled: tileEnabled, 
        oldTiles: { quantity: Number(tileOldQty) || 0, rate: Number(tileOldRate) || 0 },
        newTiles: { quantity: Number(tileNewQty) || 0, rate: Number(tileNewRate) || 0 }
      },
      Number(expense) || 0
    );
  }, [oldQty, oldRate, newQty, newRate, tileEnabled, tileOldQty, tileOldRate, tileNewQty, tileNewRate, expense]);

  const handleCalculate = () => {
    if (!siteName) {
      alert('कृपया साइट या क्लाइंट का नाम दर्ज करें');
      return;
    }
    setShowResults(true);
  };

  const handleSave = () => {
    const entry: WorkEntry = {
      id: editData ? editData.id : crypto.randomUUID(),
      date,
      siteName,
      oldBricks: { quantity: Number(oldQty) || 0, rate: Number(oldRate) || 0 },
      newBricks: { quantity: Number(newQty) || 0, rate: Number(newRate) || 0 },
      tileWork: { 
        enabled: tileEnabled, 
        oldTiles: { quantity: Number(tileOldQty) || 0, rate: Number(tileOldRate) || 0 },
        newTiles: { quantity: Number(tileNewQty) || 0, rate: Number(tileNewRate) || 0 }
      },
      expense: Number(expense) || 0,
      totalWorkValue: results.totalWorkValue,
      netProfit: results.netProfit,
      createdAt: Date.now()
    };
    onSave(entry);
    
    // Update default rates in settings
    setSettings({
      defaultOldBrickRate: Number(oldRate) || settings.defaultOldBrickRate,
      defaultNewBrickRate: Number(newRate) || settings.defaultNewBrickRate,
      defaultOldTileRate: Number(tileOldRate) || settings.defaultOldTileRate,
      defaultNewTileRate: Number(tileNewRate) || settings.defaultNewTileRate,
    });
  };

  const resetForm = () => {
    setSiteName('');
    setOldQty('');
    setNewQty('');
    setTileEnabled(false);
    setTileOldQty('');
    setTileNewQty('');
    setExpense('');
    setShowResults(false);
    setDate(format(new Date(), 'yyyy-MM-dd'));
  };

  return (
    <div className="space-y-8">
      {/* Input Section */}
      <div className="bg-white/90 backdrop-blur-md p-8 rounded-[28px] border border-white/50 shadow-xl shadow-blue-900/5">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-2 h-8 bg-[#1E4BD2] rounded-full" />
            <h2 className="text-2xl font-bold tracking-tight">🧱 ईंट / टाइल कार्य विवरण</h2>
          </div>
          {editData && (
            <button 
              onClick={onCancelEdit}
              className="px-4 py-2 bg-rose-50 text-rose-500 rounded-full text-xs font-bold flex items-center gap-2 hover:bg-rose-100 transition-all"
            >
              <Trash2 className="w-3 h-3" /> एडिटिंग रद्द करें
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div className="space-y-2">
            <label className="text-sm font-bold text-[#475569] flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[#1E4BD2]" />
              📅 काम की तारीख
            </label>
            <input 
              type="date" 
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-5 py-3 bg-white border border-[#E2E8F0] rounded-[20px] focus:ring-4 focus:ring-[#1E4BD2]/10 focus:border-[#1E4BD2] outline-none transition-all font-medium"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-[#475569] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#1E4BD2]" />
              👤 नाम / साइट
            </label>
            <input 
              type="text" 
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="जैसे: रमेश जी का मकान"
              className="w-full px-5 py-3 bg-white border border-[#E2E8F0] rounded-[20px] focus:ring-4 focus:ring-[#1E4BD2]/10 focus:border-[#1E4BD2] outline-none transition-all font-medium"
              list="site-suggestions"
            />
            <datalist id="site-suggestions">
              {suggestions.map(s => <option key={s} value={s} />)}
            </datalist>
          </div>
        </div>

        <div className="space-y-8">
          {/* Bricks Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-widest text-[#1E4BD2]">🧱 ईंट कार्य</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid grid-cols-2 gap-3 p-4 bg-[#F8FAFC] rounded-[24px] border border-[#E2E8F0]">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-[#94A3B8] uppercase">पुरानी (Qty)</span>
                  <input type="number" value={oldQty} onChange={(e) => setOldQty(e.target.value)} placeholder="0" className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[14px] outline-none focus:border-[#1E4BD2]" />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-[#94A3B8] uppercase">रेट (₹/1000)</span>
                  <input type="number" value={oldRate} onChange={(e) => setOldRate(e.target.value)} placeholder="0" className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[14px] outline-none focus:border-[#1E4BD2]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 p-4 bg-[#F8FAFC] rounded-[24px] border border-[#E2E8F0]">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-[#94A3B8] uppercase">नयी (Qty)</span>
                  <input type="number" value={newQty} onChange={(e) => setNewQty(e.target.value)} placeholder="0" className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[14px] outline-none focus:border-[#1E4BD2]" />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-[#94A3B8] uppercase">रेट (₹/1000)</span>
                  <input type="number" value={newRate} onChange={(e) => setNewRate(e.target.value)} placeholder="0" className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[14px] outline-none focus:border-[#1E4BD2]" />
                </div>
              </div>
            </div>
          </div>

          {/* Tiles Toggle */}
          <div className="pt-2">
            <button 
              onClick={() => setTileEnabled(!tileEnabled)}
              className="flex items-center gap-3 group"
            >
              <div className={cn(
                "w-12 h-6 rounded-full transition-all relative flex items-center px-1",
                tileEnabled ? "bg-[#1E4BD2]" : "bg-[#CBD5E1]"
              )}>
                <div className={cn("w-4 h-4 bg-white rounded-full transition-transform", tileEnabled ? "translate-x-6" : "translate-x-0")} />
              </div>
              <span className="text-sm font-bold text-[#475569] group-hover:text-[#1E4BD2] transition-colors">🧩 टाइल कार्य जोड़ें</span>
            </button>
          </div>

          {/* Tiles Section (Animated) */}
          <AnimatePresence>
            {tileEnabled && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="grid grid-cols-2 gap-3 p-4 bg-[#F8FAFC] rounded-[24px] border border-[#E2E8F0]">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-[#94A3B8] uppercase">पुरानी टाइल (Qty)</span>
                      <input type="number" value={tileOldQty} onChange={(e) => setTileOldQty(e.target.value)} placeholder="0" className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[14px] outline-none focus:border-[#1E4BD2]" />
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-[#94A3B8] uppercase">रेट (₹/1000)</span>
                      <input type="number" value={tileOldRate} onChange={(e) => setTileOldRate(e.target.value)} placeholder="0" className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[14px] outline-none focus:border-[#1E4BD2]" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 p-4 bg-[#F8FAFC] rounded-[24px] border border-[#E2E8F0]">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-[#94A3B8] uppercase">नयी टाइल (Qty)</span>
                      <input type="number" value={tileNewQty} onChange={(e) => setNewQty(e.target.value)} placeholder="0" className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[14px] outline-none focus:border-[#1E4BD2]" />
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-[#94A3B8] uppercase">रेट (₹/1000)</span>
                      <input type="number" value={tileNewRate} onChange={(e) => setNewRate(e.target.value)} placeholder="0" className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[14px] outline-none focus:border-[#1E4BD2]" />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Expense Section */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-[#475569] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-rose-500" />
              💸 कुल खर्चा (स्वयं डालें)
            </label>
            <input 
              type="number" 
              value={expense}
              onChange={(e) => setExpense(e.target.value)}
              placeholder="खर्चा राशि यहाँ लिखें..."
              className="w-full px-5 py-3 bg-white border border-[#E2E8F0] rounded-[20px] focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none transition-all font-bold text-rose-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-12">
          <button 
            onClick={handleCalculate}
            className="w-full bg-[#1E4BD2] text-white font-bold py-4 rounded-full hover:shadow-lg hover:shadow-blue-200 transition-all active:scale-95 flex items-center justify-center gap-3"
          >
            ✨ कैलकुलेट करें
          </button>
          <button 
            onClick={resetForm}
            className="w-full bg-white text-[#475569] font-bold py-4 rounded-full border border-[#E2E8F0] hover:bg-[#F8FAFC] transition-all active:scale-95"
          >
            🔄 रीसेट
          </button>
        </div>
      </div>

      {/* Results View */}
      <AnimatePresence>
        {showResults && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-[28px] border border-[#E2E8F0] shadow-2xl overflow-hidden"
          >
            <div className="bg-[#F8FAFC] p-8 border-b border-[#E2E8F0]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#1E4BD2] rounded-2xl flex items-center justify-center text-white text-xl">
                    📐
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#94A3B8] uppercase tracking-widest">साइट समरी</p>
                    <p className="text-xl font-bold">{siteName}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-[#94A3B8] uppercase tracking-widest">तारीख</p>
                  <p className="font-bold">{formatHindiDate(date)}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-10">
                <ResultPanel title="🧱 ईंट कार्य" icon="🧱">
                  <ResultRow label="पुरानी ईंट" value={results.oldBrickTotal} sub={`${oldQty} @ ₹${oldRate}`} />
                  <ResultRow label="नयी ईंट" value={results.newBrickTotal} sub={`${newQty} @ ₹${newRate}`} />
                  <div className="border-t border-[#E2E8F0] mt-3 pt-3 flex justify-between font-bold text-[#1E4BD2]">
                    <span>कुल ईंट</span>
                    <span>₹{results.brickTotal.toFixed(2)}</span>
                  </div>
                </ResultPanel>

                <ResultPanel title="🧩 टाइल कार्य" icon="🧩">
                  <ResultRow label="पुरानी टाइल" value={results.oldTileTotal} sub={`${tileOldQty} @ ₹${tileOldRate}`} />
                  <ResultRow label="नयी टाइल" value={results.newTileTotal} sub={`${tileNewQty} @ ₹${tileNewRate}`} />
                  <div className="border-t border-[#E2E8F0] mt-3 pt-3 flex justify-between font-bold text-[#1E4BD2]">
                    <span>कुल टाइल</span>
                    <span>₹{results.tileTotal.toFixed(2)}</span>
                  </div>
                </ResultPanel>
              </div>
            </div>

            <div className="p-8">
              <div className="bg-gradient-to-br from-white to-[#F1F5F9] border border-[#D9E2EF] rounded-[24px] p-6 space-y-4">
                <div className="flex justify-between items-center text-sm font-bold">
                   <span className="text-[#64748B]">📌 कुल काम</span>
                   <span className="text-[#0E9F6E] text-lg">₹ {results.totalWorkValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between items-center text-sm font-bold">
                   <span className="text-[#64748B]">💸 कुल खर्चा</span>
                   <span className="text-rose-500">₹ {Number(expense).toLocaleString('en-IN')}</span>
                </div>
                <div className="pt-4 border-t border-[#D9E2EF] flex justify-between items-center">
                   <span className="text-lg font-bold flex items-center gap-2">
                     {results.netProfit >= 0 ? <span className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold">🟢</span> : <span className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 font-bold">🔴</span>}
                     {results.netProfit >= 0 ? 'बचत' : 'टूट'}
                   </span>
                   <span className={cn("text-3xl font-extrabold tracking-tighter", results.netProfit >= 0 ? 'text-[#0E9F6E]' : 'text-rose-600')}>
                     {results.netProfit >= 0 ? '+' : '-'} ₹ {Math.abs(results.netProfit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                   </span>
                </div>
              </div>

              <button 
                onClick={handleSave}
                className="w-full bg-[#1E4BD2] text-white font-bold py-5 rounded-full mt-8 shadow-xl shadow-blue-200 hover:brightness-95 transition-all text-lg flex items-center justify-center gap-3"
              >
                💾 एंट्री सेव करें
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
