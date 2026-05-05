import React, { useState } from 'react';
import { ShieldAlert, Trash2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AdminDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  targetName: string;
}

export function AdminDeleteModal({ isOpen, onClose, onConfirm, targetName }: AdminDeleteModalProps) {
  const [step, setStep] = useState(1);
  const [confirmText, setConfirmText] = useState('');

  const resetAndClose = () => {
    setStep(1);
    setConfirmText('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={resetAndClose} />
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white w-full max-w-md rounded-[40px] shadow-2xl relative overflow-hidden p-8"
      >
        <div className="flex justify-between items-center mb-6">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <button onClick={resetAndClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <h3 className="text-2xl font-black text-[#1E293B] mb-2">एडमिन डिलीट (Safe Mode)</h3>
        <p className="text-sm text-gray-500 mb-8">आप <b>"{targetName}"</b> को हमेशा के लिए हटाने जा रहे हैं।</p>

        <div className="space-y-6">
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in slide-in-from-right-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">स्टेप 1: क्या आप वाकई इसे हटाना चाहते हैं?</p>
              <button 
                onClick={() => setStep(2)}
                className="w-full py-4 bg-gray-100 text-gray-900 font-bold rounded-2xl hover:bg-rose-50 hover:text-rose-600 transition-all"
              >
                हाँ, आगे बढ़ें
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 animate-in fade-in slide-in-from-right-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">स्टेप 2: यह डेटा वापिस नहीं आएगा।</p>
              <div className="flex gap-3">
                <button onClick={resetAndClose} className="flex-1 py-4 bg-gray-100 font-bold rounded-2xl">कैंसिल</button>
                <button onClick={() => setStep(3)} className="flex-1 py-4 bg-rose-600 text-white font-bold rounded-2xl">मुझे पता है</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 animate-in fade-in slide-in-from-right-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">स्टेप 3: कन्फर्म करने के लिए "DELETE" लिखें</p>
              <input 
                type="text" 
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="यहाँ DELETE लिखें..."
                className="w-full p-4 bg-rose-50 border-2 border-rose-100 rounded-2xl outline-none focus:border-rose-500 font-black text-rose-600 placeholder:text-rose-200"
                autoFocus
              />
              <button 
                disabled={confirmText !== 'DELETE'}
                onClick={() => {
                   onConfirm();
                   resetAndClose();
                }}
                className="w-full py-4 bg-rose-600 text-white font-bold rounded-2xl disabled:opacity-30 disabled:grayscale transition-all shadow-lg shadow-rose-200"
              >
                फॉरएवर डिलीट करें
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
