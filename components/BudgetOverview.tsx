import React from 'react';
import { ShoppingListSummary, ThresholdState } from '../types';
import { AlertTriangle, CheckCircle } from 'lucide-react';

interface Props {
  summary: ShoppingListSummary;
  isSidebar?: boolean;
}

const StatusIcon = ({ status }: { status: ThresholdState }) => {
  if (status === 'critical' || status === 'warning') return <AlertTriangle size={18} className="text-white" />;
  return <CheckCircle size={18} className="text-white" />;
};

export const BudgetOverview: React.FC<Props> = ({ summary, isSidebar = false }) => {
  const { subtotal, budget, remaining, thresholdState } = summary;
  
  if (budget <= 0) return null;

  const percentage = Math.min(100, (subtotal / budget) * 100);
  
  const statusColors = {
    ok: 'bg-emerald-500',
    warning: 'bg-amber-500',
    critical: 'bg-rose-600',
  };

  const progressColor = {
    ok: 'bg-emerald-400',
    warning: 'bg-amber-400',
    critical: 'bg-rose-400',
  };

  const containerClasses = isSidebar 
    ? "w-full" 
    : "fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-2xl p-4 pb-4 z-20";

  return (
    <div className={containerClasses}>
      <div className={isSidebar ? "" : "max-w-3xl mx-auto"}>
        <div className="flex justify-between items-end mb-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Total Spent</span>
              {!isSidebar && thresholdState !== 'ok' && (
                <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase text-white tracking-widest leading-none flex items-center gap-1 ${statusColors[thresholdState]}`}>
                  <StatusIcon status={thresholdState} />
                  {thresholdState === 'warning' ? 'Warning 80%' : 'Exceeded'}
                </span>
              )}
            </div>
            <div className="text-2xl font-black text-slate-900 leading-none">
              R{subtotal.toFixed(2)}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-medium">of R{budget.toFixed(2)} budget</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1">Remaining</div>
            <div className={`text-xl font-black leading-none ${remaining < 0 ? 'text-rose-600' : 'text-slate-700'}`}>
              R{remaining.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="relative h-3 bg-slate-100 rounded-full overflow-hidden">
          <div 
            className={`absolute top-0 left-0 h-full transition-all duration-700 cubic-bezier(0.4, 0, 0.2, 1) ${progressColor[thresholdState]}`}
            style={{ width: `${percentage}%` }}
          />
        </div>

        {/* Alerts Overlay (Sidebar Only) */}
        {thresholdState !== 'ok' && isSidebar && (
          <div className={`mt-4 px-4 py-3 rounded-xl flex items-center gap-3 text-xs text-white font-bold uppercase tracking-wide shadow-lg shadow-indigo-100 ${statusColors[thresholdState]}`}>
            <StatusIcon status={thresholdState} />
            <span>
               {thresholdState === 'warning' ? 'Budget Warning (80%) font-bold' : 'Budget Exceeded! font-bold'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
