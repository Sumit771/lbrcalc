import React from 'react';
import { LogIn, Building2 } from 'lucide-react';
import { motion } from 'motion/react';

interface AuthProps {
  onSignIn: () => void;
  loading: boolean;
}

export function Auth({ onSignIn, loading }: AuthProps) {
  return (
    <div className="min-h-screen bg-[#F0F5FE] flex items-center justify-center p-4">
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-md bg-white p-10 rounded-[48px] shadow-2xl shadow-blue-900/10 border border-white text-center"
      >
        <div className="w-20 h-20 bg-[#1E4BD2] rounded-[28px] flex items-center justify-center text-white mx-auto mb-8 shadow-xl shadow-blue-200">
          <Building2 className="w-10 h-10" />
        </div>
        <h1 className="text-3xl font-black text-[#1E293B] mb-2 tracking-tight">निर्माण हिसाब</h1>
        <p className="text-[#64748B] font-bold mb-10 uppercase tracking-[0.2em] text-xs">प्रोफेशनल लेजर एवं कैलकुलेटर</p>
        
        <div className="space-y-4">
          <button 
            disabled={loading}
            onClick={onSignIn}
            className="w-full py-5 bg-[#1E4BD2] text-white rounded-[24px] font-black shadow-xl shadow-blue-200 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {loading ? (
              <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <LogIn className="w-6 h-6" />
                गूगल से साइन-इन करें
              </>
            )}
          </button>
          <p className="text-[10px] text-[#94A3B8] font-bold uppercase px-8">
            साइन-इन करके आप सुरक्षित रूप से अपना डेटा कहीं भी एक्सेस कर सकते हैं।
          </p>
        </div>
        
        <div className="mt-12 pt-8 border-t border-[#F1F5F9] grid grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-lg font-black text-[#1E293B]">100%</p>
            <p className="text-[8px] font-bold text-[#94A3B8] uppercase">सुरक्षित</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-black text-[#1E293B]">Cloud</p>
            <p className="text-[8px] font-bold text-[#94A3B8] uppercase">बैकअप</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-black text-[#1E293B]">Free</p>
            <p className="text-[8px] font-bold text-[#94A3B8] uppercase">एक्सेस</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
