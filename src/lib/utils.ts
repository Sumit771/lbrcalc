import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const hindiMonths = ["जनवरी","फरवरी","मार्च","अप्रैल","मई","जून","जुलाई","अगस्त","सितंबर","अक्टूबर","नवंबर","दिसंबर"];

export function formatHindiDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return `${d.getDate()} ${hindiMonths[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateDDMMYY(dateStr: string): string {
  if (!dateStr) return "—";
  const [y, m, d] = dateStr.split('-');
  return `${d}-${m}-${y}`;
}

export function calculateEntry(
  oldBricks: { quantity: number; rate: number },
  newBricks: { quantity: number; rate: number },
  tileWork: { 
    enabled: boolean; 
    oldTiles: { quantity: number; rate: number }; 
    newTiles: { quantity: number; rate: number } 
  },
  expense: number
) {
  const oldBrickTotal = (oldBricks.quantity * oldBricks.rate) / 1000;
  const newBrickTotal = (newBricks.quantity * newBricks.rate) / 1000;
  
  let oldTileTotal = 0;
  let newTileTotal = 0;
  
  if (tileWork.enabled) {
    oldTileTotal = (tileWork.oldTiles.quantity * tileWork.oldTiles.rate) / 1000;
    newTileTotal = (tileWork.newTiles.quantity * tileWork.newTiles.rate) / 1000;
  }
  
  const brickTotal = oldBrickTotal + newBrickTotal;
  const tileTotal = oldTileTotal + newTileTotal;
  const totalWorkValue = brickTotal + tileTotal;
  const netProfit = totalWorkValue - expense;

  return {
    oldBrickTotal,
    newBrickTotal,
    brickTotal,
    oldTileTotal,
    newTileTotal,
    tileTotal,
    totalWorkValue,
    netProfit
  };
}
