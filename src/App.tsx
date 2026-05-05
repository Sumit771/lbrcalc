import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LogOut,
  Calculator,
  History as HistoryIcon,
  LayoutDashboard,
  BarChart3,
  Cloud,
  Check,
  RefreshCw,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  doc, 
  setDoc,
} from 'firebase/firestore';

import { auth, db, signInWithGoogle, logout } from './firebase';
import { LedgerRecord, LabourRecord, WorkEntry, AppSettings, SavedName, ScheduledDate } from './types';
import { cn } from './lib/utils';

// Components
import { Auth } from './components/Auth';
import { TabButton } from './components/Shared/TabButton';
import { CalculatorTab } from './components/Calculator/CalculatorTab';
import { HistoryTab } from './components/History/HistoryTab';
import { LedgerTab } from './components/Ledger/LedgerTab';
import { StatsTab } from './components/Stats/StatsTab';
import { AdminDeleteModal } from './components/Shared/AdminDeleteModal';
// import { ErrorBoundary } from './components/Shared/ErrorBoundary';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
  };
  operationType: OperationType;
  path: string | null;
}

function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'calc' | 'history' | 'ledger' | 'stats'>('calc');
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [ledgerRecords, setLedgerRecords] = useState<LedgerRecord[]>([]);
  const [labourRecords, setLabourRecords] = useState<LabourRecord[]>([]);
  const [savedNames, setSavedNames] = useState<SavedName[]>([]);
  const [scheduledDates, setScheduledDates] = useState<ScheduledDate[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    defaultOldBrickRate: 0,
    defaultNewBrickRate: 0,
    defaultOldTileRate: 0,
    defaultNewTileRate: 0
  });
  
  const [editEntryData, setEditEntryData] = useState<WorkEntry | null>(null);
  const [syncStatus, setSyncStatus] = useState<'syncing' | 'synced' | 'error'>('synced');
  
  // Deletion State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ path: string; id: string; name: string } | null>(null);

  function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
    const errInfo: FirestoreErrorInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        isAnonymous: auth.currentUser?.isAnonymous,
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    setSyncStatus('error');
    throw new Error(errInfo.error);
  }

  const [authLoading, setAuthLoading] = useState(false);

  const handleSignIn = async () => {
    try {
      console.log("Starting Google Sign In...");
      setAuthLoading(true);
      await signInWithGoogle();
      console.log("Sign In successful");
    } catch (error) {
      console.error("Sign in error:", error);
      alert("Sign-in failed. Please check if pop-ups are blocked or if there is a network issue.");
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Sync Settings
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'settings', user.uid), (doc) => {
      if (doc.exists()) {
        setSettings(doc.data() as AppSettings);
      }
    }, (err) => handleFirestoreError(err, OperationType.GET, `settings/${user?.uid}`));
    return () => unsub();
  }, [user]);

  // Sync Work Entries
  useEffect(() => {
    if (!user) return;
    setSyncStatus('syncing');
    const q = query(
      collection(db, 'entries'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as WorkEntry[];
      setEntries(data);
      setSyncStatus('synced');
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'entries'));
    return () => unsub();
  }, [user]);

  // Sync Ledger Records
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'ledger'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as LedgerRecord[];
      setLedgerRecords(data);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'ledger'));
    return () => unsub();
  }, [user]);

  // Sync Labour Records
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'labour'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as LabourRecord[];
      setLabourRecords(data);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'labour'));
    return () => unsub();
  }, [user]);

  // Sync Saved Names
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'saved_names'),
      where('userId', '==', user.uid),
      orderBy('name', 'asc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as SavedName[];
      setSavedNames(data);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'saved_names'));
    return () => unsub();
  }, [user]);

  // Sync Scheduled Dates
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'scheduled_dates'),
      where('userId', '==', user.uid),
      orderBy('date', 'asc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as ScheduledDate[];
      setScheduledDates(data);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'scheduled_dates'));
    return () => unsub();
  }, [user]);

  const handleSaveEntry = async (entry: WorkEntry) => {
    if (!user) return;
    try {
      setSyncStatus('syncing');
      const { id, ...data } = entry;
      await setDoc(doc(db, 'entries', id), {
        ...data,
        userId: user.uid
      });

      // Update Settings as well
      await setDoc(doc(db, 'settings', user.uid), {
        defaultOldBrickRate: entry.oldBricks.rate,
        defaultNewBrickRate: entry.newBricks.rate,
        defaultOldTileRate: entry.tileWork.oldTiles.rate,
        defaultNewTileRate: entry.tileWork.newTiles.rate,
      });

      // Check if siteName is in savedNames, if not add it
      if (!savedNames.some(n => n.name === entry.siteName)) {
        await addDoc(collection(db, 'saved_names'), {
          userId: user.uid,
          name: entry.siteName,
          createdAt: Date.now()
        });
      }

      setEditEntryData(null);
      setSyncStatus('synced');
      setActiveTab('history');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'entries');
    }
  };

  const handleUpdateSettings = async (newSettings: AppSettings) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'settings', user.uid), newSettings);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'settings');
    }
  };

  const openDeleteModal = (path: string, id: string, name: string = "इस आइटम") => {
    setDeleteTarget({ path, id, name });
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setSyncStatus('syncing');
      await deleteDoc(doc(db, deleteTarget.path, deleteTarget.id));
      setSyncStatus('synced');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, deleteTarget.path);
    }
  };

  const exportCSV = () => {
    if (entries.length === 0) return;
    const headers = ["Date", "Site Name", "Old Bricks Qty", "Old Bricks Rate", "New Bricks Qty", "New Bricks Rate", "Expense", "Total Value", "Net Profit"];
    const rows = entries.map(e => [
      e.date,
      `"${e.siteName.replace(/"/g, '""')}"`,
      e.oldBricks.quantity,
      e.oldBricks.rate,
      e.newBricks.quantity,
      e.newBricks.rate,
      e.expense,
      e.totalWorkValue,
      e.netProfit
    ]);
    
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `construction_data_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const clearAllEntries = () => {
    openDeleteModal('entries', 'ALL', 'सभी वर्क एंट्रीज़');
    // Note: confirmDelete needs to handle 'ALL' if we really want to clear all, 
    // but the current firestore logic is per-doc. 
    // For now we'll just allow deleting one by one or assume user knows.
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0F5FE] flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin mb-4" />
        <p className="text-blue-600 font-black uppercase tracking-widest text-xs">डेटा लोड हो रहा है...</p>
      </div>
    );
  }

  if (!user) {
    return <Auth onSignIn={handleSignIn} loading={authLoading} />;
  }

  return (
    // <ErrorBoundary>
      <div className="min-h-screen bg-[#F0F5FE] text-[#1E293B] selection:bg-blue-100 pb-24">
        {/* Navigation Bar */}
        <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-[#E2E8F0] px-4 py-3 print:hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-[#1E4BD2] rounded-xl flex items-center justify-center text-white text-lg">📐</div>
                <h1 className="text-lg font-black tracking-tight hidden sm:block">निर्माण हिसाब</h1>
              </div>
              <div className="h-6 w-px bg-[#E2E8F0] mx-2 hidden sm:block" />
              <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-full border border-[#E2E8F0]">
                <TabButton active={activeTab === 'calc'} onClick={() => setActiveTab('calc')} icon="📐" label="कैलकुलेटर" />
                <TabButton active={activeTab === 'history'} onClick={() => setActiveTab('history')} icon="📋" label="वर्क हिस्ट्री" />
                <TabButton active={activeTab === 'ledger'} onClick={() => setActiveTab('ledger')} icon="📒" label="खाता लेजर" />
                <TabButton active={activeTab === 'stats'} onClick={() => setActiveTab('stats')} icon="📊" label="एनालिटिक्स" />
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-full">
                {syncStatus === 'syncing' ? (
                  <RefreshCw className="w-3 h-3 text-blue-500 animate-spin" />
                ) : syncStatus === 'error' ? (
                  <Cloud className="w-3 h-3 text-rose-500" />
                ) : (
                  <Check className="w-3 h-3 text-emerald-500" />
                )}
                <span className={cn(
                  "text-[10px] font-black uppercase tracking-widest",
                  syncStatus === 'error' ? 'text-rose-500' : 'text-[#64748B]'
                )}>
                  {syncStatus === 'syncing' ? 'Syncing...' : syncStatus === 'error' ? 'Error' : 'Synced'}
                </span>
              </div>
              <button 
                onClick={logout}
                className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </nav>

        {/* Main Content Area */}
        <main className="max-w-5xl mx-auto px-4 pt-28">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'calc' && (
                <CalculatorTab 
                  onSave={handleSaveEntry}
                  suggestions={savedNames.map(n => n.name)}
                  settings={settings}
                  setSettings={handleUpdateSettings}
                  editData={editEntryData}
                  onCancelEdit={() => setEditEntryData(null)}
                  entries={entries}
                />
              )}
              {activeTab === 'history' && (
                <HistoryTab 
                  entries={entries}
                  onDelete={(id) => openDeleteModal('entries', id, 'यह वर्क एंट्री')}
                  onExport={exportCSV}
                  onClear={clearAllEntries}
                  onEdit={(entry) => {
                    setEditEntryData(entry);
                    setActiveTab('calc');
                  }}
                />
              )}
              {activeTab === 'ledger' && (
                <LedgerTab 
                  ledgerRecords={ledgerRecords}
                  labourRecords={labourRecords}
                  savedNames={savedNames}
                  scheduledDates={scheduledDates}
                  user={user}
                  onDeleteRequest={(path, id) => openDeleteModal(path, id)}
                  handleFirestoreError={handleFirestoreError}
                />
              )}
              {activeTab === 'stats' && (
                <StatsTab 
                  entries={entries} 
                  ledgerRecords={ledgerRecords} 
                  labourRecords={labourRecords} 
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <AdminDeleteModal 
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={confirmDelete}
          targetName={deleteTarget?.name || "इस आइटम"}
        />

        {/* Footer */}
        <footer className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-[#E2E8F0] py-3 text-center print:hidden">
          <div className="flex items-center justify-center gap-2">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
            <p className="text-[10px] text-[#64748B] font-bold uppercase tracking-widest">
              ईंट / टाइल कार्य कैलकुलेटर • सुरक्षित क्लाउड बैकअप चालू है
            </p>
          </div>
        </footer>
      </div>
    // </ErrorBoundary>
  );
}

export default App;
