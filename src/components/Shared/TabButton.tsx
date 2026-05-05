import React from 'react';
import { cn } from '../../lib/utils';

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  icon: string;
  label: string;
}

export function TabButton({ active, onClick, icon, label }: TabButtonProps) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all duration-300",
        active 
          ? "bg-[#1E4BD2] text-white shadow-md shadow-blue-200 scale-105" 
          : "text-[#64748B] hover:bg-[#F8FAFC]"
      )}
    >
      <span>{icon}</span>
      <span className={cn("hidden lg:inline", active ? "inline" : "")}>{label}</span>
    </button>
  );
}
