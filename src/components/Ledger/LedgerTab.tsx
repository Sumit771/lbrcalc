import React, { useState, useMemo, useRef } from 'react';
import { 
  Settings as SettingsIcon, 
  AlertCircle, 
  CheckCircle2, 
  Trash2, 
  Calendar as CalendarIcon, 
  Plus, 
  CreditCard 
} from 'lucide-react';
import { format, addDays } from 'date-fns';
import html2pdf from 'html2pdf.js';
import { User } from 'firebase/auth';
import { collection, addDoc, doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../../firebase';
import { LedgerRecord, LabourRecord, SavedName, ScheduledDate } from '../../types';
import { cn, formatDateDDMMYY, formatHindiDate } from '../../lib/utils';

// Since OperationType is used in handleFirestoreError, we need to import or define it.
// I'll define it here for now if I can't easily import it from a shared types file.
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface LedgerTabProps {
  ledgerRecords: LedgerRecord[];
  labourRecords: LabourRecord[];
  savedNames: SavedName[];
  scheduledDates: ScheduledDate[];
  user: User;
  onDeleteRequest: (path: string, id: string) => void;
  handleFirestoreError: (error: unknown, operationType: OperationType, path: string | null) => void;
}

export function LedgerTab({ 
  ledgerRecords, 
  labourRecords, 
  savedNames, 
  scheduledDates, 
  user, 
  onDeleteRequest,
  handleFirestoreError
}: LedgerTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<'entry' | 'daily_bulk' | 'labourer' | 'date' | 'daterow' | 'scheduled_dates'>('entry');
  const [pdfConfig, setPdfConfig] = useState({
    orientation: 'landscape' as const,
    size: 'a4',
    fontSize: 12,
    margin: 15
  });

  // Daily Bulk Entry State
  const [bulkDailyDate, setBulkDailyDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [dailyAmounts, setDailyAmounts] = useState<Record<string, string>>({});
  const dailyInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Master Ledger State
  const [ledgerDate, setLedgerDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [krishan, setKrishan] = useState('');
  const [labour, setLabour] = useState('');

  // Labour Entry State & Modal
  const [indDate, setIndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [indName, setIndName] = useState('');
  const [indAmount, setIndAmount] = useState('');
  const [editingLabourId, setEditingLabourId] = useState<string | null>(null);
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);

  // Bulk Entry State
  const [bulkRows, setBulkRows] = useState<{ date: string; amount: string; id: string }[]>([]);
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [defaultAmount, setDefaultAmount] = useState('');
  const [showBulkGenerator, setShowBulkGenerator] = useState(false);

  // Scheduled Dates Management State
  const [bulkDatesInput, setBulkDatesInput] = useState('');

  const amountInputRef = useRef<HTMLInputElement>(null);

  const suggestNextDate = (name: string) => {
    const records = labourRecords.filter(r => r.name === name);
    if (records.length > 0) {
      const sorted = [...records].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const lastDate = new Date(sorted[0].date);
      return format(addDays(lastDate, 1), 'yyyy-MM-dd');
    }
    return format(new Date(), 'yyyy-MM-dd');
  };

  const handleOpenEntryModal = (name: string) => {
    setIndName(name);
    setIndAmount('');
    setIndDate(suggestNextDate(name));
    setEditingLabourId(null);
    setBulkRows([{ date: suggestNextDate(name), amount: '', id: Math.random().toString(36).substr(2, 9) }]);
    setIsEntryModalOpen(true);
    setShowBulkGenerator(false);
    // Autofocus amount after a short delay for modal animation
    setTimeout(() => amountInputRef.current?.focus(), 300);
  };

  const generateBulkDates = () => {
    if (!startDate || !endDate) return;
    const start = new Date(startDate);
    const end = new Date(endDate);
    const rows = [];
    let current = start;
    while (current <= end) {
      rows.push({
        date: format(current, 'yyyy-MM-dd'),
        amount: defaultAmount,
        id: Math.random().toString(36).substr(2, 9)
      });
      current = addDays(current, 1);
    }
    setBulkRows(rows);
    setShowBulkGenerator(false);
  };

  const handleAddBulkRow = () => {
    const lastDate = bulkRows.length > 0 ? bulkRows[bulkRows.length - 1].date : format(new Date(), 'yyyy-MM-dd');
    setBulkRows([...bulkRows, {
      date: format(addDays(new Date(lastDate), 1), 'yyyy-MM-dd'),
      amount: defaultAmount,
      id: Math.random().toString(36).substr(2, 9)
    }]);
  };

  const updateBulkRow = (id: string, field: 'date' | 'amount', value: string) => {
    setBulkRows(bulkRows.map(row => row.id === id ? { ...row, [field]: value } : row));
  };

  const removeBulkRow = (id: string) => {
    if (bulkRows.length > 1) {
      setBulkRows(bulkRows.filter(row => row.id !== id));
    }
  };

  const suggestedDates = [
    "2025-09-16", "2025-09-28", "2025-10-19", "2025-11-06",
    "2025-11-20", "2025-12-07", "2025-12-20", "2026-01-07"
  ];

  const getNextAvailableDate = () => {
    const usedDates = ledgerRecords.map(r => r.date);
    for (let d of suggestedDates) {
      if (!usedDates.includes(d)) return d;
    }
    return format(new Date(), 'yyyy-MM-dd');
  };

  const handleAddLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ledgerRecords.some(r => r.date === ledgerDate)) {
      alert(`⚠️ खाता एंट्री ${ledgerDate} के लिए पहले से मौजूद है!`);
      return;
    }
    try {
      await addDoc(collection(db, 'ledger'), {
        userId: user.uid,
        date: ledgerDate,
        krishan: Number(krishan),
        labour: Number(labour),
        createdAt: Date.now()
      });
      setKrishan('');
      setLabour('');
      setLedgerDate(getNextAvailableDate());
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'ledger');
    }
  };

  // BUG FIX: Implementing Atomic Bulk Writes in handleSaveDailyBulk
  const handleSaveDailyBulk = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    const entriesToSave = Object.entries(dailyAmounts).filter(([_, amount]) => amount && Number(amount) > 0);
    if (entriesToSave.length === 0) {
      alert("⚠️ कृपया कम से कम एक लेबर की राशि भरें!");
      return;
    }

    try {
      const batch = writeBatch(db);
      
      entriesToSave.forEach(([nameId, amount]) => {
        const nameObj = savedNames.find(n => n.id === nameId);
        const newDocRef = doc(collection(db, 'labour'));
        batch.set(newDocRef, {
          userId: user.uid,
          date: bulkDailyDate,
          name: nameObj ? nameObj.name : 'Unknown',
          amount: Number(amount),
          createdAt: Date.now()
        });
      });
      
      await batch.commit();
      
      // Auto fill next date and clear amounts
      setBulkDailyDate(prev => format(addDays(new Date(prev), 1), 'yyyy-MM-dd'));
      setDailyAmounts({});
      
      // Focus the first input of the next date
      if (savedNames.length > 0) {
        setTimeout(() => dailyInputRefs.current[savedNames[0].id]?.focus(), 100);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'labour');
    }
  };

  const handleAddLabour = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    // Validate rows
    const validRows = bulkRows.filter(r => r.date && r.amount);
    if (validRows.length === 0 && !editingLabourId) {
      alert("⚠️ कृपया कम से कम एक वैध एंट्री भरें!");
      return;
    }

    try {
      if (editingLabourId) {
        // Edit mode (single record)
        if (!indDate || !indAmount) {
          alert("⚠️ कृपया सभी फील्ड भरें!");
          return;
        }
        await updateDoc(doc(db, 'labour', editingLabourId), {
          date: indDate,
          name: indName,
          amount: Number(indAmount)
        });
        setEditingLabourId(null);
      } else {
        // Bulk mode - also use batch here for consistency
        const batch = writeBatch(db);
        validRows.forEach(row => {
          const newDocRef = doc(collection(db, 'labour'));
          batch.set(newDocRef, {
            userId: user.uid,
            date: row.date,
            name: indName,
            amount: Number(row.amount),
            createdAt: Date.now()
          });
        });
        await batch.commit();
      }
      setIndAmount('');
      setBulkRows([]);
      setIsEntryModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, editingLabourId ? OperationType.UPDATE : OperationType.WRITE, 'labour');
    }
  };

  const totals = useMemo(() => {
    const k = ledgerRecords.reduce((sum, r) => sum + r.krishan, 0);
    const l = ledgerRecords.reduce((sum, r) => sum + r.labour, 0);
    
    // Total Labour from detailed entries
    const detailedLabourTotal = labourRecords.reduce((sum, r) => sum + r.amount, 0);
    const isConsistent = detailedLabourTotal === l;

    return { 
      krishan: k, 
      labour: l, 
      shiv: k - l, 
      detailedLabourTotal, 
      isConsistent 
    };
  }, [ledgerRecords, labourRecords]);

  const labourerSummary = useMemo(() => {
    const summary: Record<string, { total: number, entries: LabourRecord[] }> = {};
    labourRecords.forEach(r => {
      if (!summary[r.name]) summary[r.name] = { total: 0, entries: [] };
      summary[r.name].total += r.amount;
      summary[r.name].entries.push(r);
    });
    return summary;
  }, [labourRecords]);

  const dateSummary = useMemo(() => {
    const summary: Record<string, { total: number, entries: LabourRecord[] }> = {};
    labourRecords.forEach(r => {
      if (!summary[r.date]) summary[r.date] = { total: 0, entries: [] };
      summary[r.date].total += r.amount;
      summary[r.date].entries.push(r);
    });
    return summary;
  }, [labourRecords]);

  const allDates = useMemo(() => {
    const dates = new Set([...ledgerRecords.map(r => r.date), ...labourRecords.map(r => r.date)]);
    return Array.from(dates).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  }, [ledgerRecords, labourRecords]);

  const exportPDF = (type: string) => {
    const element = document.getElementById(`ledger-report-${type}`);
    if (!element) return;
    
    const wrapper = document.createElement('div');
    wrapper.style.padding = '20px';
    wrapper.style.backgroundColor = 'white';
    
    const header = document.createElement('div');
    header.innerHTML = `
      <div style="margin-bottom: 25px; text-align: center; font-family: sans-serif; border-bottom: 1px solid #E2E8F0; padding-bottom: 15px;">
        <h1 style="margin: 0; color: #1E4BD2; text-transform: capitalize;">${type.replace('_', ' ')} रिपोर्ट</h1>
        <p style="margin: 5px 0; color: #64748B; font-weight: bold;">जनरेट की गई: ${format(new Date(), 'dd MMMM yyyy, hh:mm a')}</p>
      </div>
    `;
    wrapper.appendChild(header);

    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.no-print').forEach(el => el.remove());
    wrapper.appendChild(clone);

    const opt = {
      margin: pdfConfig.margin,
      filename: `${type}_report_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.pdf`,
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
      jsPDF: { unit: 'mm' as const, format: pdfConfig.size as any, orientation: pdfConfig.orientation }
    };
    html2pdf().from(wrapper).set(opt).save();
  };

  const exportAllPDF = () => {
    const wrapper = document.createElement('div');
    wrapper.style.padding = '20px';
    wrapper.style.backgroundColor = 'white';
    
    // Add a title header for the Master PDF
    const header = document.createElement('div');
    header.innerHTML = `
      <div style="margin-bottom: 40px; text-align: center; font-family: sans-serif; border-bottom: 2px solid #1E4BD2; padding-bottom: 20px;">
        <h1 style="margin: 0; color: #1E4BD2; font-size: 32px;">मास्टर लेजर रिपोर्ट (Master Ledger Report)</h1>
        <p style="margin: 10px 0; color: #64748B; font-weight: bold; font-size: 18px;">खाताधारक: ${user.displayName || 'User'}</p>
        <p style="margin: 5px 0; color: #94A3B8; font-size: 14px;">रिपोर्ट जनरेट की गई: ${format(new Date(), 'dd MMMM yyyy, hh:mm a')}</p>
      </div>
    `;
    wrapper.appendChild(header);

    const ids = ['main', 'tab1', 'tab2', 'tab3', 'tab4'];
    
    // Add person accounts too
    const personAccountDiv = document.getElementById('ledger-report-person-accounts');
    
    ids.forEach((id, index) => {
      const el = document.getElementById(`ledger-report-${id}`);
      if (el) {
        const clone = el.cloneNode(true) as HTMLElement;
        clone.style.marginBottom = '40px';
        if (index > 0) clone.style.pageBreakBefore = 'always';
        
        // Remove export buttons from clone
        clone.querySelectorAll('.no-print').forEach(btn => btn.remove());
        
        wrapper.appendChild(clone);
      }
    });

    if (personAccountDiv) {
      const clone = personAccountDiv.cloneNode(true) as HTMLElement;
      clone.style.pageBreakBefore = 'always';
      clone.querySelectorAll('.no-print').forEach(btn => btn.remove());
      wrapper.appendChild(clone);
    }

    const opt = {
      margin: pdfConfig.margin,
      filename: `Master_Ledger_Report_${format(new Date(), 'yyyy-MM-dd')}.pdf`,
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm' as const, format: pdfConfig.size as any, orientation: pdfConfig.orientation }
    };
    html2pdf().from(wrapper).set(opt).save();
  };

  return (
    <div className="space-y-8 pb-10">
      <div className="bg-emerald-50/50 p-6 rounded-[28px] border border-emerald-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h4 className="text-emerald-700 font-bold flex items-center gap-2">
            <SettingsIcon className="w-4 h-4" /> PDF सेटिंग्स
          </h4>
          <div className="flex gap-4">
            <select 
              value={pdfConfig.orientation}
              onChange={(e) => setPdfConfig({...pdfConfig, orientation: e.target.value as any})}
              className="bg-white border border-emerald-200 rounded-xl p-2 text-xs font-bold outline-none"
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
            <select 
              value={pdfConfig.size}
              onChange={(e) => setPdfConfig({...pdfConfig, size: e.target.value})}
              className="bg-white border border-emerald-200 rounded-xl p-2 text-xs font-bold outline-none"
            >
              <option value="a4">A4</option>
              <option value="a3">A3</option>
            </select>
          </div>
        </div>
        <button 
          onClick={exportAllPDF}
          className="px-6 py-3 bg-emerald-600 text-white rounded-2xl font-black text-sm hover:shadow-lg shadow-emerald-200 active:scale-95 transition-all flex items-center gap-2"
        >
          📄 मास्टर रिपोर्ट डाउनलोड करें (All in One)
        </button>
      </div>

      <div className="bg-white p-8 rounded-[32px] border border-white shadow-xl shadow-blue-900/5">
        <form id="ledger-entry-form" onSubmit={handleAddLedger} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="space-y-2">
            <label className="text-sm font-bold text-[#64748B]">तारीख</label>
            <input 
              type="date" 
              value={ledgerDate}
              onChange={(e) => setLedgerDate(e.target.value)}
              className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-[#64748B]">कृष्ण राशि (₹)</label>
            <input 
              type="number" 
              value={krishan}
              onChange={(e) => setKrishan(e.target.value)}
              className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500"
              placeholder="0"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-[#64748B]">लेबर राशि (₹)</label>
            <input 
              type="number" 
              value={labour}
              onChange={(e) => setLabour(e.target.value)}
              className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500"
              placeholder="0"
              required
            />
          </div>
          <button type="submit" className="w-full p-3 bg-[#1E4BD2] text-white rounded-2xl font-bold hover:shadow-lg hover:shadow-blue-200 transition-all active:scale-95">
            एंट्री जोड़ें
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-[28px] border border-white shadow-lg text-center">
          <span className="text-xs font-bold text-[#94A3B8] uppercase tracking-widest">कुल कृष्ण</span>
          <p className="text-2xl font-black mt-1 text-blue-600">₹{totals.krishan.toLocaleString()}</p>
        </div>
        <div className="bg-white p-6 rounded-[28px] border border-white shadow-lg text-center relative group">
          <span className="text-xs font-bold text-[#94A3B8] uppercase tracking-widest">कुल लेबर</span>
          <div className="flex items-center justify-center gap-2 mt-1">
            <p className="text-2xl font-black text-amber-600">₹{totals.labour.toLocaleString()}</p>
            {!totals.isConsistent && (
              <div className="group relative">
                <AlertCircle className="w-5 h-5 text-rose-500 animate-pulse cursor-help" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-rose-600 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 shadow-xl">
                  ⚠️ बेमेल (Mismatch): मास्टर कुल (₹{totals.labour.toLocaleString()}) और विस्तृत एंट्रियों का कुल (₹{totals.detailedLabourTotal.toLocaleString()}) अलग हैं।
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="bg-white p-6 rounded-[28px] border border-white shadow-lg text-center">
          <span className="text-xs font-bold text-[#94A3B8] uppercase tracking-widest">कुल शिव (बचत)</span>
          <p className="text-2xl font-black mt-1 text-emerald-600">₹{totals.shiv.toLocaleString()}</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-[#E2E8F0] overflow-hidden" id="ledger-report-main">
        <div className="p-6 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
          <h3 className="font-bold text-lg">मुख्य लेजर लिस्ट</h3>
          <button onClick={() => exportPDF('main')} className="px-4 py-2 bg-blue-50 text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-100 no-print">
            PDF डाउनलोड
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#F1F5F9]/50">
                <th className="p-4 text-xs font-bold text-[#64748B] uppercase">तारीख</th>
                <th className="p-4 text-xs font-bold text-[#64748B] uppercase">कृष्ण</th>
                <th className="p-4 text-xs font-bold text-[#64748B] uppercase">लेबर</th>
                <th className="p-4 text-xs font-bold text-[#64748B] uppercase">शिव</th>
                <th className="p-4 text-xs font-bold text-[#64748B] uppercase no-print">एक्शन</th>
              </tr>
            </thead>
            <tbody>
              {ledgerRecords.map(r => {
                const detailedTotalForDate = dateSummary[r.date]?.total || 0;
                const matches = detailedTotalForDate === r.labour;

                return (
                  <tr key={r.id} className="border-t border-[#F1F5F9] hover:bg-[#F8FAFC]/50">
                    <td className="p-4 text-sm font-medium">
                      <div className="flex flex-col">
                        <span>{formatDateDDMMYY(r.date)}</span>
                        <span className="text-[10px] text-[#94A3B8] font-bold">{formatHindiDate(r.date)}</span>
                      </div>
                    </td>
                    <td className="p-4 text-sm font-bold text-blue-600">₹{r.krishan}</td>
                    <td className="p-4 text-sm font-bold text-amber-600">
                      <div className="flex items-center gap-2">
                        ₹{r.labour}
                        {!matches && (
                          <div className="group relative">
                            <AlertCircle className="w-4 h-4 text-rose-500 cursor-help" />
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-40 p-2 bg-rose-600 text-white text-[9px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 shadow-xl">
                              विस्तृत कुल: ₹{detailedTotalForDate.toLocaleString()} (बेमेल)
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-sm font-bold text-emerald-600">₹{r.krishan - r.labour}</td>
                    <td className="p-4 no-print">
                      <button onClick={() => onDeleteRequest('ledger', r.id)} className="text-rose-500 hover:scale-110 transition-transform">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border-t-2 border-[#E2E8F0] pt-12">
        <h3 className="text-2xl font-black text-center mb-8 text-[#64748B]">व्यक्तिगत लेबर विवरण</h3>
        
        <div className="flex gap-2 bg-[#E2E8F0]/30 p-2 rounded-2xl mb-8 w-fit mx-auto overflow-x-auto no-scrollbar">
          <button 
            onClick={() => setActiveSubTab('entry')}
            className={cn("px-6 py-2 rounded-xl text-sm font-bold transition-all flex-shrink-0", activeSubTab === 'entry' ? "bg-white text-blue-600 shadow-sm" : "text-[#64748B]")}
          >डाटा एंट्री</button>
          <button 
            onClick={() => setActiveSubTab('daily_bulk')}
            className={cn("px-6 py-2 rounded-xl text-sm font-bold transition-all flex-shrink-0", activeSubTab === 'daily_bulk' ? "bg-white text-blue-600 shadow-sm" : "text-[#64748B]")}
          >बल्क डेली एंट्री</button>
          <button 
            onClick={() => setActiveSubTab('labourer')}
            className={cn("px-6 py-2 rounded-xl text-sm font-bold transition-all flex-shrink-0", activeSubTab === 'labourer' ? "bg-white text-blue-600 shadow-sm" : "text-[#64748B]")}
          >लेबर सारांश</button>
          <button 
            onClick={() => setActiveSubTab('date')}
            className={cn("px-6 py-2 rounded-xl text-sm font-bold transition-all flex-shrink-0", activeSubTab === 'date' ? "bg-white text-blue-600 shadow-sm" : "text-[#64748B]")}
          >तारीखवार</button>
          <button 
            onClick={() => setActiveSubTab('daterow')}
            className={cn("px-6 py-2 rounded-xl text-sm font-bold transition-all flex-shrink-0", activeSubTab === 'daterow' ? "bg-white text-blue-600 shadow-sm" : "text-[#64748B]")}
          >कम्प्रीहेंसिव</button>
          <button 
            onClick={() => setActiveSubTab('scheduled_dates')}
            className={cn("px-6 py-2 rounded-xl text-sm font-bold transition-all flex-shrink-0", activeSubTab === 'scheduled_dates' ? "bg-white text-emerald-600 shadow-sm" : "text-[#64748B]")}
          >तारीख मास्टर (KHATA)</button>
        </div>

        {activeSubTab === 'scheduled_dates' && (
        <div className="animate-in fade-in slide-in-from-top-4 duration-300 max-w-4xl mx-auto">
          <div className="bg-white p-8 rounded-[40px] border border-white shadow-2xl shadow-blue-900/10 mb-8">
            <h3 className="text-2xl font-black text-[#1E293B] mb-2">शेड्यूल तारीख मास्टर (KHATA Master)</h3>
            <p className="text-sm font-bold text-[#64748B] mb-8">यहाँ से आप वो तारीखें सेट कर सकते हैं जिन पर आप पूरे लेबर का हिसाब (KHATA) डालना चाहते हैं।</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <label className="text-xs font-black text-emerald-600 uppercase tracking-widest">तारीखें पेस्ट करें (DD-MM-YYYY / JSON)</label>
                <textarea 
                  value={bulkDatesInput}
                  onChange={(e) => setBulkDatesInput(e.target.value)}
                  placeholder='["01-09-2025", "15-09-2025", ...]'
                  className="w-full h-48 p-4 bg-[#F8FAFC] border-2 border-[#E2E8F0] rounded-3xl outline-none focus:border-emerald-500 font-mono text-sm leading-relaxed"
                />
                <button 
                  onClick={async () => {
                    if (!user) return;
                    try {
                      let rawDates: string[] = [];
                      try {
                        rawDates = JSON.parse(bulkDatesInput);
                      } catch {
                        // Split by newlines, commas, or spaces
                        rawDates = bulkDatesInput.split(/[\n,\s]+/).map(d => d.trim()).filter(d => d.length > 0);
                      }
                      
                      if (!Array.isArray(rawDates)) throw new Error('Invalid format');
                      
                      const processedDates = rawDates.map(d => {
                        // Handle DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
                        const parts = d.split(/[-/.]/);
                        if (parts.length === 3) {
                          if (parts[0].length === 2 && parts[2].length === 4) {
                            // Likely DD-MM-YYYY
                            return `${parts[2]}-${parts[1]}-${parts[0]}`;
                          }
                          if (parts[0].length === 4) {
                            // Likely YYYY-MM-DD
                            return d.replace(/[/.]/g, '-');
                          }
                        }
                        // Handle DDMMYYYY
                        if (d.length === 8 && /^\d+$/.test(d)) {
                          const day = d.substring(0, 2);
                          const month = d.substring(2, 4);
                          const year = d.substring(4, 8);
                          return `${year}-${month}-${day}`;
                        }
                        return d;
                      }).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));

                      if (processedDates.length === 0) {
                        alert('कोई मान्य तारीख नहीं मिली। कृपया DD-MM-YYYY फॉर्मेट का उपयोग करें।');
                        return;
                      }

                      for (const d of processedDates) {
                        // Check if already exists to avoid duplicates
                        const exists = scheduledDates.some(sd => sd.date === d);
                        if (!exists) {
                          await addDoc(collection(db, 'scheduled_dates'), {
                            userId: user.uid,
                            date: d,
                            createdAt: Date.now()
                          });
                        }
                      }
                      setBulkDatesInput('');
                      alert(`${processedDates.length} तारीखें सफलतापूर्वक अपडेट की गईं।`);
                    } catch (e) {
                      console.error(e);
                      alert('त्रुटि: कृपया मान्य तारीखें डालें (जैसे: 30-03-2025)।');
                    }
                  }}
                  className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black shadow-lg shadow-emerald-100 hover:scale-105 transition-all"
                >
                  तारीखें सुरक्षित करें
                </button>
              </div>

              <div className="bg-[#F8FAFC] p-6 rounded-[32px] border border-[#E2E8F0] max-h-[400px] overflow-y-auto">
                <h4 className="font-black text-sm mb-4 flex items-center justify-between">
                  सुरक्षित तारीखें
                  <span className="bg-emerald-100 text-emerald-600 px-2 py-1 rounded-lg text-[10px]">{scheduledDates.length}</span>
                </h4>
                <div className="space-y-2">
                    {scheduledDates.length === 0 ? (
                      <p className="text-center text-xs text-slate-400 py-10 font-bold italic">कोई तारीख सेट नहीं की गई।</p>
                    ) : scheduledDates.map(sd => (
                      <div key={sd.id} className="flex items-center justify-between p-3 bg-white border border-[#E2E8F0] rounded-xl hover:border-emerald-200 group">
                        <div className="flex flex-col">
                          <span className="font-bold text-sm text-[#1E293B]">{formatDateDDMMYY(sd.date)}</span>
                          <span className="text-[10px] text-[#64748B] font-bold">{formatHindiDate(sd.date)}</span>
                        </div>
                        <button 
                          onClick={() => onDeleteRequest('scheduled_dates', sd.id)}
                          className="text-rose-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity p-2"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-8 rounded-[40px] border border-white shadow-2xl shadow-blue-900/10">
            <h3 className="text-2xl font-black text-[#1E293B] mb-6">शेड्यूल बैच एंट्री (Batch Entry View)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-[#F1F5F9]/50">
                    <th className="p-4 text-[10px] font-bold text-emerald-600 uppercase">तारीख</th>
                    <th className="p-4 text-[10px] font-bold text-emerald-600 uppercase">लेजर रिकॉर्ड (Status)</th>
                    <th className="p-4 text-[10px] font-bold text-emerald-600 uppercase text-right">एक्शन</th>
                  </tr>
                </thead>
                <tbody>
                    {scheduledDates.map(sd => {
                      const record = ledgerRecords.find(r => r.date === sd.date);
                      return (
                        <tr key={sd.id} className="border-t border-[#F1F5F9] hover:bg-emerald-50/30 transition-colors">
                          <td className="p-4">
                            <div className="flex flex-col">
                              <span className="font-black text-sm">{formatDateDDMMYY(sd.date)}</span>
                              <span className="text-[10px] font-bold text-slate-400">{formatHindiDate(sd.date)}</span>
                            </div>
                          </td>
                          <td className="p-4">
                          {record ? (
                            <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> सुरक्षित (K: ₹{record.krishan}, L: ₹{record.labour})
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-slate-400 italic">रिकॉर्ड नहीं मिला</span>
                          )}
                        </td>
                        <td className="p-4 text-right">
                          <button 
                            onClick={() => {
                              setLedgerDate(sd.date);
                              if (record) {
                                setKrishan(record.krishan.toString());
                                setLabour(record.labour.toString());
                              } else {
                                setKrishan('');
                                setLabour('');
                              }
                              setActiveSubTab('entry');
                              document.getElementById('ledger-entry-form')?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            className="text-[10px] font-black uppercase text-blue-600 hover:underline"
                          >
                            {record ? 'एडिट करें' : 'शुरू करें'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'daily_bulk' && (
          <div className="animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="bg-white p-8 rounded-[40px] border border-white shadow-2xl shadow-blue-900/10 mb-8 max-w-4xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 border-b border-[#F1F5F9] pb-6">
                <div>
                  <h3 className="text-2xl font-black text-[#1E293B]">बल्क डेली एंट्री (Bulk Daily)</h3>
                  <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest mt-1">तारीखवार सभी लेबर का हिसाब</p>
                </div>
                <div className="flex items-center gap-3 bg-blue-50 p-2 rounded-2xl border border-blue-100">
                  <CalendarIcon className="w-5 h-5 text-blue-600 ml-2" />
                  <input 
                    type="date" 
                    value={bulkDailyDate}
                    onChange={(e) => setBulkDailyDate(e.target.value)}
                    className="bg-transparent font-black text-blue-600 outline-none text-lg"
                  />
                </div>
              </div>

              {scheduledDates.length > 0 && (
                <div className="mb-8 flex flex-wrap gap-2">
                  <p className="w-full text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest mb-1">शेड्यूल तारीखें (Scheduled Dates):</p>
                  {scheduledDates.map(sd => (
                    <button 
                      key={sd.id}
                      onClick={() => setBulkDailyDate(sd.date)}
                      className={cn(
                        "px-3 py-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center",
                        bulkDailyDate === sd.date ? "bg-emerald-600 text-white shadow-lg scale-105" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                      )}
                    >
                      <span className="text-[10px] opacity-70">{formatHindiDate(sd.date)}</span>
                      <span>{formatDateDDMMYY(sd.date)}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-4 mb-8">
                {savedNames.length === 0 ? (
                  <div className="text-center py-12 bg-[#F8FAFC] rounded-3xl border-2 border-dashed border-[#E2E8F0]">
                    <p className="font-bold text-[#64748B]">कोई लेबर नहीं मिला। कृपया मास्टर लेजर में जाकर नाम जोड़ें।</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-4">
                    {savedNames.map((name, index) => (
                      <div key={name.id} className="flex items-center justify-between group">
                        <label className="font-bold text-[#1E293B] text-sm flex-1">{name.name}</label>
                        <div className="w-32 relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[#94A3B8]">₹</span>
                          <input 
                            ref={(el) => dailyInputRefs.current[name.id] = el}
                            type="number"
                            placeholder="0"
                            value={dailyAmounts[name.id] || ''}
                            onChange={(e) => setDailyAmounts({...dailyAmounts, [name.id]: e.target.value})}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                if (index < savedNames.length - 1) {
                                  dailyInputRefs.current[savedNames[index + 1].id]?.focus();
                                } else {
                                  handleSaveDailyBulk();
                                }
                              }
                            }}
                            className="w-full p-3 pl-7 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl outline-none focus:border-blue-500 focus:bg-white text-sm font-black text-blue-600 transition-all text-right"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col md:flex-row items-center justify-end gap-6 pt-6 border-t border-[#F1F5F9]">
                <button 
                  onClick={() => handleSaveDailyBulk()}
                  className="w-full md:w-auto px-12 py-4 bg-[#1E4BD2] text-white rounded-3xl font-black shadow-xl shadow-blue-200 hover:scale-105 transition-all text-lg flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-6 h-6" /> सुरक्षित करें
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'entry' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
              {/* Sidebar: Name Selection */}
              <div className="lg:col-span-1 space-y-4">
                <div className="bg-white p-6 rounded-[32px] border border-white shadow-xl shadow-blue-900/5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-black text-sm text-[#64748B] uppercase tracking-widest">लेबर चुनें</h3>
                  </div>
                  <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                    {savedNames.length === 0 && (
                      <p className="text-[10px] text-rose-500 font-bold bg-rose-50 p-3 rounded-xl italic">
                        कोई नाम नहीं मिला।
                      </p>
                    )}
                    {savedNames.map(n => (
                      <button 
                        key={n.id}
                        onClick={() => handleOpenEntryModal(n.name)}
                        className="w-full text-left p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl hover:bg-blue-50 hover:border-blue-200 transition-all group flex items-center justify-between"
                      >
                        <span className="font-bold text-sm">{n.name}</span>
                        <Plus className="w-4 h-4 text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Main: Entry List */}
              <div className="lg:col-span-3">
                <div className="bg-white rounded-[32px] border border-[#E2E8F0] overflow-hidden" id="ledger-report-tab1">
                  <div className="p-6 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
                    <h3 className="font-bold text-lg">लेबर डाटा लिस्ट</h3>
                    <div className="flex gap-2">
                      <button onClick={() => exportPDF('tab1')} className="px-4 py-2 bg-blue-50 text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-100 no-print">
                        PDF डाउनलोड
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-[#F1F5F9]/50">
                          <th className="p-4 text-xs font-bold text-[#64748B] uppercase">तारीख</th>
                          <th className="p-4 text-xs font-bold text-[#64748B] uppercase">नाम</th>
                          <th className="p-4 text-xs font-bold text-[#64748B] uppercase">राशि</th>
                          <th className="p-4 text-xs font-bold text-[#64748B] uppercase no-print">एक्शन</th>
                        </tr>
                      </thead>
                      <tbody>
                        {labourRecords.length === 0 ? (
                          <tr><td colSpan={4} className="p-8 text-center text-[#94A3B8] font-medium">कोई रिकॉर्ड नहीं मिला। लेबर चुनें और एंट्री करें।</td></tr>
                        ) : labourRecords.map(r => (
                          <tr key={r.id} className="border-t border-[#F1F5F9] hover:bg-[#F8FAFC]/50">
                            <td className="p-4 text-sm font-medium">{formatDateDDMMYY(r.date)}</td>
                            <td className="p-4 text-sm font-bold">{r.name}</td>
                            <td className="p-4 text-sm font-bold text-emerald-600">₹{r.amount}</td>
                            <td className="p-4 no-print flex gap-2">
                              <button 
                                onClick={() => {
                                  setIndDate(r.date);
                                  setIndName(r.name);
                                  setIndAmount(r.amount.toString());
                                  setEditingLabourId(r.id);
                                  setIsEntryModalOpen(true);
                                }} 
                                className="text-blue-500 hover:scale-110 transition-transform"
                                title="Edit"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button onClick={() => onDeleteRequest('labour', r.id)} className="text-rose-500 hover:scale-110 transition-transform">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Entry Modal */}
            {isEntryModalOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                <div 
                  onClick={() => setIsEntryModalOpen(false)}
                  className="absolute inset-0 bg-blue-900/20 backdrop-blur-sm"
                />
                <div className="bg-white w-full max-w-lg rounded-[40px] shadow-2xl relative overflow-hidden flex flex-col animate-in zoom-in duration-200">
                  <div className="p-8 bg-white border-b border-[#F1F5F9] flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-8 h-8 bg-blue-600/10 text-blue-600 rounded-lg flex items-center justify-center text-lg">👷</span>
                        <h3 className="text-xl font-black text-[#1E293B]">{editingLabourId ? 'एंट्री सुधारें' : 'नई लेबर एंट्री'}</h3>
                      </div>
                      <p className="text-[#64748B] text-xs font-bold uppercase tracking-widest">{indName}</p>
                    </div>
                    <button 
                      onClick={() => setIsEntryModalOpen(false)}
                      className="w-10 h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl flex items-center justify-center text-[#94A3B8] hover:text-rose-500 hover:bg-rose-50 transition-all"
                    >
                      <Trash2 className="w-5 h-5 rotate-45" />
                    </button>
                  </div>

                  <div className="p-8 pb-4 flex flex-col gap-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                    {!editingLabourId && (
                      <div className="bg-white border-2 border-dashed border-[#E2E8F0] p-6 rounded-[32px] hover:border-blue-400/50 transition-colors">
                        <button 
                          type="button"
                          onClick={() => setShowBulkGenerator(!showBulkGenerator)}
                          className="flex items-center justify-between w-full text-[#1E293B] font-bold text-sm"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                              <CalendarIcon className="w-4 h-4" />
                            </div>
                            <span>बल्क तारीखें बनाएँ (Bulk)</span>
                          </div>
                          <SettingsIcon className={cn("w-4 h-4 text-[#94A3B8] transition-transform", showBulkGenerator ? "rotate-180" : "")} />
                        </button>
                        
                        {showBulkGenerator && (
                          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="space-y-1.5">
                              <label className="text-[10px] uppercase font-bold text-[#94A3B8] ml-2">शुरुआत</label>
                              <input 
                                type="date" 
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl outline-none text-xs font-bold focus:border-blue-500"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] uppercase font-bold text-[#94A3B8] ml-2">समाप्ति</label>
                              <input 
                                type="date" 
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl outline-none text-xs font-bold focus:border-blue-500"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] uppercase font-bold text-[#94A3B8] ml-2">राशि (₹)</label>
                              <div className="flex gap-2">
                                <input 
                                  type="number" 
                                  value={defaultAmount}
                                  onChange={(e) => setDefaultAmount(e.target.value)}
                                  placeholder="0"
                                  className="w-full p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl outline-none text-xs font-bold focus:border-blue-500"
                                />
                                <button 
                                  type="button" 
                                  onClick={generateBulkDates}
                                  className="bg-blue-600 text-white px-4 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all shadow-md active:scale-95"
                                >
                                  OK
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {editingLabourId ? (
                      <div className="space-y-6 animate-in fade-in duration-200">
                        <div className="space-y-2">
                          <label className="text-sm font-bold text-[#64748B] flex items-center gap-2 ml-2">
                            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                              <CalendarIcon className="w-4 h-4" />
                            </div>
                            <span>तारीख</span>
                          </label>
                          <input 
                            type="date" 
                            value={indDate}
                            onChange={(e) => setIndDate(e.target.value)}
                            className="w-full p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 font-black text-blue-600"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-bold text-[#64748B] flex items-center gap-2 ml-2">
                            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
                              <CreditCard className="w-4 h-4" />
                            </div>
                            <span>राशि (Amount ₹)</span>
                          </label>
                          <input 
                            type="number" 
                            value={indAmount}
                            onChange={(e) => setIndAmount(e.target.value)}
                            className="w-full p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-3xl font-black text-emerald-600"
                            required
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        <div className="flex justify-between items-center px-2">
                          <h4 className="text-xs font-bold text-[#94A3B8] uppercase tracking-widest">एंट्री लिस्ट (Entries)</h4>
                          <button 
                            type="button" 
                            onClick={handleAddBulkRow}
                            className="text-xs font-bold text-blue-600 flex items-center gap-2 px-3 py-1.5 bg-blue-50 rounded-full hover:bg-blue-100 transition-colors"
                          >
                            <Plus className="w-3 h-3" /> नई तारीख
                          </button>
                        </div>
                        
                        <div className="space-y-3">
                          {bulkRows.map((row, idx) => (
                            <div key={row.id} className="flex gap-4 items-center group animate-in slide-in-from-left-2 duration-200">
                              <div className="flex-1">
                                <input 
                                  type="date" 
                                  value={row.date}
                                  onChange={(e) => updateBulkRow(row.id, 'date', e.target.value)}
                                  className="w-full p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl outline-none text-sm font-bold focus:border-blue-500 focus:bg-white shadow-sm transition-all"
                                />
                              </div>
                              <div className="flex-1 relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A3B8] text-sm font-black">₹</span>
                                <input 
                                  type="number" 
                                  placeholder="राशि"
                                  value={row.amount}
                                  ref={idx === bulkRows.length - 1 ? amountInputRef : null}
                                  onChange={(e) => updateBulkRow(row.id, 'amount', e.target.value)}
                                  className="w-full p-4 pl-8 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl outline-none text-sm font-black text-emerald-600 focus:border-blue-500 focus:bg-white shadow-sm transition-all"
                                  onKeyDown={(e) => { 
                                    if(e.key === 'Enter') { 
                                      e.preventDefault(); 
                                      if (idx === bulkRows.length - 1) {
                                        handleAddBulkRow();
                                      } 
                                    } 
                                  }}
                                />
                              </div>
                              {bulkRows.length > 1 && (
                                <button 
                                  type="button" 
                                  onClick={() => removeBulkRow(row.id)}
                                  className="w-12 h-12 flex items-center justify-center bg-rose-50 text-rose-500 rounded-2xl hover:bg-rose-100 transition-colors flex-shrink-0"
                                >
                                  <Trash2 className="w-5 h-5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <form onSubmit={handleAddLabour} className="p-8 pt-4 space-y-6">
                    <div className="grid grid-cols-2 gap-4 pb-2">
                      <button 
                        type="button" 
                        onClick={() => setIsEntryModalOpen(false)}
                        className="bg-[#F8FAFC] text-[#64748B] py-5 rounded-[24px] font-bold border border-[#E2E8F0] hover:bg-[#F1F5F9] transition-all active:scale-95 shadow-sm"
                      >
                        रद्द करें
                      </button>
                      <button 
                        type="submit" 
                        className="bg-[#1E4BD2] text-white py-5 rounded-[24px] font-bold hover:shadow-xl hover:shadow-blue-200 transition-all active:scale-95 flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        {editingLabourId ? 'अपडेट' : 'सबमिट करें'} 
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {activeSubTab === 'labourer' && (
          <div className="animate-in fade-in slide-in-from-right-4 duration-300" id="ledger-report-tab2">
            <div className="flex justify-between items-center mb-6 px-4">
              <h4 className="font-bold text-[#64748B]">व्यक्तिगत लेबर सारांश</h4>
              <button onClick={() => exportPDF('tab2')} className="px-4 py-2 bg-blue-50 text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-100 no-print">
                PDF डाउनलोड
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(Object.entries(labourerSummary) as [string, { total: number, entries: LabourRecord[] }][]).map(([name, data]) => (
                <div key={name} className="bg-white p-6 rounded-[28px] border border-[#E2E8F0] shadow-sm">
                  <h4 className="text-blue-600 font-bold border-b border-[#F1F5F9] pb-3 mb-4">{name}</h4>
                  <div className="space-y-2 mb-4">
                    {data.entries.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()).map(e => (
                      <div key={e.id} className="flex justify-between text-xs font-medium text-[#64748B]">
                        <span>{formatDateDDMMYY(e.date)}</span>
                        <span>₹{e.amount}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between pt-3 border-t-2 border-dashed border-[#F1F5F9]">
                    <span className="text-xs font-bold text-[#94A3B8] uppercase">कुल</span>
                    <span className="font-black text-blue-600">₹{data.total}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSubTab === 'date' && (
          <div className="animate-in fade-in slide-in-from-left-4 duration-300" id="ledger-report-tab3">
            <div className="flex justify-between items-center mb-6 px-4">
              <h4 className="font-bold text-[#64748B]">तारीखवार लेबर सारांश</h4>
              <button onClick={() => exportPDF('tab3')} className="px-4 py-2 bg-blue-50 text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-100 no-print">
                PDF डाउनलोड
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(Object.entries(dateSummary) as [string, { total: number, entries: LabourRecord[] }][]).sort((a,b) => new Date(b[0]).getTime() - new Date(a[0]).getTime()).map(([d, data]) => (
                <div key={d} className="bg-white p-6 rounded-[28px] border border-[#E2E8F0] shadow-sm">
                  <h4 className="text-blue-600 font-bold border-b border-[#F1F5F9] pb-3 mb-1">{formatDateDDMMYY(d)}</h4>
                  <p className="text-[10px] text-[#64748B] font-bold mb-4 uppercase tracking-widest">{formatHindiDate(d)}</p>
                  <div className="space-y-2 mb-4">
                    {data.entries.map(e => (
                      <div key={e.id} className="flex justify-between text-xs font-medium text-[#64748B]">
                        <span>{e.name}</span>
                        <span>₹{e.amount}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between pt-3 border-t-2 border-dashed border-[#F1F5F9]">
                    <span className="text-xs font-bold text-[#94A3B8] uppercase">कुल</span>
                    <span className="font-black text-blue-600">₹{data.total}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSubTab === 'daterow' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="bg-white rounded-[32px] border border-[#E2E8F0] overflow-hidden shadow-xl" id="ledger-report-tab4">
              <div className="p-6 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
                <h3 className="font-bold text-lg">कम्प्रीहेंसिव रिपोर्ट (Date & Row)</h3>
                <button onClick={() => exportPDF('tab4')} className="px-4 py-2 bg-blue-50 text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-100 no-print">
                  PDF डाउनलोड
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-[#F1F5F9]/50">
                      <th className="p-4 text-xs font-bold text-[#64748B] uppercase">तारीख</th>
                      <th className="p-4 text-xs font-bold text-[#64748B] uppercase">लेबर नाम एवं विवरण</th>
                      <th className="p-4 text-xs font-bold text-[#64748B] uppercase">लेबर योग</th>
                      <th className="p-4 text-xs font-bold text-[#64748B] uppercase">कृष्ण</th>
                      <th className="p-4 text-xs font-bold text-[#64748B] uppercase">शिव</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allDates.reverse().map(d => {
                      const main = ledgerRecords.find(r => r.date === d);
                      const inds = labourRecords.filter(r => r.date === d);
                      const rowSum = inds.reduce((s, i) => s + i.amount, 0);
                      const k = main ? main.krishan : 0;
                      const s = main ? (main.krishan - main.labour) : 0;
                      
                      return (
                        <tr key={d} className="border-t border-[#F1F5F9] hover:bg-[#F8FAFC]/50">
                          <td className="p-4 text-sm font-medium">
                            <div className="flex flex-col">
                              <span>{formatDateDDMMYY(d)}</span>
                              <span className="text-[10px] text-[#94A3B8] font-bold">{formatHindiDate(d)}</span>
                            </div>
                          </td>
                          <td className="p-4 text-xs text-[#64748B] max-w-xs">{inds.map(i => `${i.name} (₹${i.amount})`).join(', ') || '-'}</td>
                          <td className="p-4 text-sm font-bold">
                            ₹{rowSum}
                            {main && rowSum !== main.labour && rowSum > 0 && (
                              <span className="block text-[8px] text-rose-500 font-black">MISSING: ₹{main.labour - rowSum}</span>
                            )}
                          </td>
                          <td className="p-4 text-sm font-bold text-blue-600">₹{k}</td>
                          <td className="p-4 text-sm font-bold text-emerald-600">₹{s}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    );
}

const Pencil = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
);
