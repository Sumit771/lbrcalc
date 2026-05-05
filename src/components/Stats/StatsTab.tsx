import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { 
  Download, 
  BarChart3,
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line,
  Legend
} from 'recharts';
import html2pdf from 'html2pdf.js';
import { WorkEntry, LedgerRecord, LabourRecord } from '../../types';
import { cn } from '../../lib/utils';

interface StatsTabProps {
  entries: WorkEntry[];
  ledgerRecords: LedgerRecord[];
  labourRecords: LabourRecord[];
}

export function StatsTab({ entries, ledgerRecords, labourRecords }: StatsTabProps) {
  const exportPDF = () => {
    const element = document.getElementById('stats-report-content');
    if (!element) return;

    const wrapper = document.createElement('div');
    wrapper.style.padding = '20px';
    wrapper.style.backgroundColor = 'white';
    
    const header = document.createElement('div');
    header.innerHTML = `
      <div style="margin-bottom: 25px; text-align: center; font-family: sans-serif; border-bottom: 2px solid #1E4BD2; padding-bottom: 15px;">
        <h1 style="margin: 0; color: #1E4BD2;">व्यापार विश्लेषण रिपोर्ट (Analytics Report)</h1>
        <p style="margin: 5px 0; color: #64748B; font-weight: bold;">जनरेट की गई: ${format(new Date(), 'dd MMMM yyyy, hh:mm a')}</p>
      </div>
    `;
    wrapper.appendChild(header);

    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.no-print').forEach(el => el.remove());
    wrapper.appendChild(clone);

    const opt = {
      margin: 10,
      filename: `analytics_report_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.pdf`,
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm' as const, format: 'a4', orientation: 'portrait' as const }
    };

    html2pdf().from(wrapper).set(opt).save();
  };

  const chartData = useMemo(() => {
    return [...entries].reverse().slice(-10).map(e => ({
      name: e.siteName.length > 8 ? e.siteName.substring(0, 8) + '...' : e.siteName,
      fullName: e.siteName,
      value: e.totalWorkValue,
      expense: e.expense,
      profit: e.netProfit
    }));
  }, [entries]);

  const stats = useMemo(() => {
    const totalValue = entries.reduce((acc, curr) => acc + (curr.totalWorkValue || 0), 0);
    const totalProfit = entries.reduce((acc, curr) => acc + (curr.netProfit || 0), 0);
    
    // Separate brick totals
    const totalOldBrickValue = entries.reduce((acc, curr) => acc + (curr.oldBricks ? (curr.oldBricks.quantity * curr.oldBricks.rate) / 1000 : 0), 0);
    const totalNewBrickValue = entries.reduce((acc, curr) => acc + (curr.newBricks ? (curr.newBricks.quantity * curr.newBricks.rate) / 1000 : 0), 0);
    const totalOldBrickQty = entries.reduce((acc, curr) => acc + (curr.oldBricks ? curr.oldBricks.quantity : 0), 0);
    const totalNewBrickQty = entries.reduce((acc, curr) => acc + (curr.newBricks ? curr.newBricks.quantity : 0), 0);
    
    // Separate tile totals
    const totalOldTileValue = entries.reduce((acc, curr) => {
      if (!curr.tileWork?.enabled || !curr.tileWork.oldTiles) return acc;
      return acc + (curr.tileWork.oldTiles.quantity * curr.tileWork.oldTiles.rate) / 1000;
    }, 0);
    const totalNewTileValue = entries.reduce((acc, curr) => {
      if (!curr.tileWork?.enabled || !curr.tileWork.newTiles) return acc;
      return acc + (curr.tileWork.newTiles.quantity * curr.tileWork.newTiles.rate) / 1000;
    }, 0);
    const totalOldTileQty = entries.reduce((acc, curr) => (curr.tileWork?.enabled && curr.tileWork.oldTiles) ? acc + curr.tileWork.oldTiles.quantity : acc, 0);
    const totalNewTileQty = entries.reduce((acc, curr) => (curr.tileWork?.enabled && curr.tileWork.newTiles) ? acc + curr.tileWork.newTiles.quantity : acc, 0);
    
    const totalBrick = totalOldBrickValue + totalNewBrickValue;
    const totalBrickQty = totalOldBrickQty + totalNewBrickQty;
    const totalTile = totalOldTileValue + totalNewTileValue;
    const totalTileQty = totalOldTileQty + totalNewTileQty;
    
    const totalExpense = entries.reduce((acc, curr) => acc + (curr.expense || 0), 0);

    const masterLabourSum = ledgerRecords.reduce((sum, r) => sum + r.labour, 0);
    const detailedLabourSum = labourRecords.reduce((sum, r) => sum + r.amount, 0);
    const isLabourConsistent = masterLabourSum === detailedLabourSum;

    return [
      { label: 'कुल एंट्रियां', value: entries.length, icon: '📋' },
      { label: 'कुल काम वैल्यू', value: `₹${totalValue.toLocaleString()}`, icon: '💰' },
      { label: 'कुल बचत/टूट', value: `₹${totalProfit.toLocaleString()}`, icon: totalProfit >= 0 ? '📈' : '📉', trend: totalProfit >= 0 ? 'up' : 'down' },
      { label: 'कुल ईंट काम', value: `₹${totalBrick.toLocaleString()}`, subValue: `${totalBrickQty.toLocaleString()} ईंटें`, icon: '🧱' },
      { 
        label: 'पुरानी बनाम नई ईंटें', 
        value: `₹${totalOldBrickValue.toLocaleString()} / ₹${totalNewBrickValue.toLocaleString()}`, 
        subValue: `${totalOldBrickQty.toLocaleString()} पु. / ${totalNewBrickQty.toLocaleString()} नई`, 
        icon: '🔗'
      },
      { label: 'कुल टाइल काम', value: `₹${totalTile.toLocaleString()}`, subValue: `${totalTileQty.toLocaleString()} टाइलें`, icon: '🧩' },
      { 
        label: 'पुरानी बनाम नई टाइलें', 
        value: `₹${totalOldTileValue.toLocaleString()} / ₹${totalNewTileValue.toLocaleString()}`, 
        subValue: `${totalOldTileQty.toLocaleString()} पु. / ${totalNewTileQty.toLocaleString()} नई`, 
        icon: '🔗'
      },
      { label: 'कुल खर्चा (वर्क)', value: `₹${totalExpense.toLocaleString()}`, icon: '💸', trend: 'down' },
      { 
        label: 'डाटा निरंतरता (Consistency)', 
        value: isLabourConsistent ? 'बिल्कुल सही' : 'मिसमैच!', 
        subValue: isLabourConsistent ? 'लेजर और लेबर डाटा मिलान सफल' : `लेजर: ₹${masterLabourSum.toLocaleString()} vs लेबर: ₹${detailedLabourSum.toLocaleString()}`,
        icon: isLabourConsistent ? '✅' : '⚠️',
        trend: isLabourConsistent ? 'up' : 'down'
      },
    ];
  }, [entries, ledgerRecords, labourRecords]);

  if (entries.length === 0) {
    return (
      <div className="py-24 text-center bg-white/50 rounded-[32px] border-2 border-dashed border-[#E2E8F0]">
        <BarChart3 className="w-16 h-16 text-[#E2E8F0] mx-auto mb-4" />
        <p className="text-[#94A3B8] font-bold text-lg">एनालिटिक्स देखने के लिए कम से कम एक एंट्री जोड़ें।</p>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <div className="flex justify-end p-2 mb-4">
        <button 
          onClick={exportPDF} 
          className="flex items-center gap-2 px-6 py-3 bg-[#1E4BD2] text-white rounded-2xl font-black shadow-lg shadow-blue-200 hover:scale-105 transition-all text-sm no-print"
        >
          <Download className="w-4 h-4" /> एनालिटिक्स PDF डाउनलोड करें
        </button>
      </div>
      
      <div id="stats-report-content" className="space-y-12 bg-transparent">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-8 rounded-[32px] border border-[#E2E8F0] shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#F0F5FE] rounded-bl-full -mr-8 -mt-8 transition-all group-hover:scale-110" />
            <span className="text-3xl mb-4 block">{stat.icon}</span>
            <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest">{stat.label}</p>
            <p className={cn(
              "text-3xl font-black tracking-tighter mt-1",
              stat.trend === 'up' ? 'text-[#0E9F6E]' : stat.trend === 'down' ? 'text-rose-600' : 'text-[#1E293B]'
            )}>
              {stat.value}
            </p>
            {stat.subValue && (
              <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-wide mt-1">{stat.subValue}</p>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[32px] border border-[#E2E8F0] shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold tracking-tight">📊 वैल्यू vs खर्चा</h3>
            <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest">आखरी {chartData.length} एंट्रियां</span>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748B' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748B' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  cursor={{ fill: '#F8FAFC' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 10, fontWeight: 700, paddingTop: 20 }} />
                <Bar name="वैल्यू" dataKey="value" fill="#1E4BD2" radius={[6, 6, 0, 0]} barSize={20} />
                <Bar name="खर्चा" dataKey="expense" fill="#E2E8F0" radius={[6, 6, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[32px] border border-[#E2E8F0] shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold tracking-tight">📈 प्रॉफिट ट्रेंड</h3>
            <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest">प्रगति ग्राफ</span>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748B' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748B' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Line name="बचत/टूट" type="monotone" dataKey="profit" stroke="#1E4BD2" strokeWidth={4} dot={{ r: 4, fill: '#1E4BD2', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      </div>

      <div className="bg-[#1A1A1A] p-8 rounded-[32px] text-white flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="space-y-2 text-center md:text-left">
          <h3 className="text-xl font-bold">अपना बिजनेस डेटा बढ़ते देखें</h3>
          <p className="text-sm text-white/60">लगातार एंट्री करने से आप अपने परफॉर्मेंस का बेहतर विश्लेषण कर पाएंगे।</p>
        </div>
        <div className="flex gap-4">
          <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-sm border border-white/10 flex flex-col items-center min-w-[120px]">
             <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">कुल एंट्रीज़</span>
             <span className="text-2xl font-bold">{entries.length}</span>
          </div>
          <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-sm border border-white/10 flex flex-col items-center min-w-[120px]">
             <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">सक्सेस रेट</span>
             <span className="text-2xl font-bold">100%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
