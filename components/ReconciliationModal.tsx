
import React from 'react';
import { ReconciliationResult } from '../types';
import { ArrowRight, TrendingUp, TrendingDown, RefreshCw, X, Check } from 'lucide-react';

interface Props {
  result: ReconciliationResult;
  currency: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ReconciliationModal: React.FC<Props> = ({ result, currency, onConfirm, onCancel }) => {
  const { changes, netBudgetImpact } = result;
  
  const isBudgetIncrease = netBudgetImpact > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onCancel} />
      
      <div className="relative bg-white rounded-t-3xl md:rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] md:max-h-[85vh]">
        
        {/* Header */}
        <div className="p-8 bg-indigo-600 text-white relative overflow-hidden">
            <div className="relative z-10">
                <h2 className="text-2xl font-black flex items-center gap-3 uppercase tracking-tighter">
                    <RefreshCw size={28} className="text-indigo-200" />
                    Price Sync
                </h2>
                <p className="text-indigo-100 text-sm mt-2 font-medium opacity-90">
                    We found updated live prices for items you added offline.
                </p>
            </div>
            {/* Decorative Circles */}
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
            <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-indigo-400/20 rounded-full blur-3xl" />
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar">
            
            {/* Net Impact Banner */}
            <div className={`mb-8 p-5 rounded-2xl flex items-center justify-between border-2 ${isBudgetIncrease ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'}`}>
                <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${isBudgetIncrease ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'}`}>
                        {isBudgetIncrease ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
                    </div>
                    <div>
                        <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Net Budget Impact</div>
                        <div className={`text-xl font-black ${isBudgetIncrease ? 'text-rose-700' : 'text-emerald-700'}`}>
                            {isBudgetIncrease ? '+' : ''}{currency}{netBudgetImpact.toFixed(2)}
                        </div>
                    </div>
                </div>
            </div>

            <h3 className="font-black text-slate-400 mb-4 text-[10px] uppercase tracking-widest">Price Changes ({changes.length})</h3>
            
            <div className="space-y-3">
                {changes.map((change) => {
                    const isIncrease = change.diff > 0;
                    return (
                        <div key={change.itemId} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                            <div className="flex-1 min-w-0">
                                <div className="font-bold text-slate-900 truncate">{change.name}</div>
                            </div>
                            
                            <div className="flex items-center gap-3 text-sm ml-4 whitespace-nowrap">
                                <span className="text-slate-400 line-through decoration-slate-300 decoration-2 font-medium">
                                    {currency}{change.oldPrice.toFixed(2)}
                                </span>
                                <ArrowRight size={14} className="text-slate-300" />
                                <span className={`font-black ${isIncrease ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {currency}{change.newPrice.toFixed(2)}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row gap-3">
            <button 
                onClick={onCancel}
                className="flex-1 py-4 px-6 bg-white border border-slate-200 text-slate-400 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-100 hover:text-slate-600 transition-all flex items-center justify-center gap-2"
            >
                <X size={18} />
                Keep Offline
            </button>
            <button 
                onClick={onConfirm}
                className="flex-1 py-4 px-6 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all flex items-center justify-center gap-2"
            >
                <Check size={18} />
                Update List
            </button>
        </div>
      </div>
    </div>
  );
};
