import React, { useState, useEffect } from 'react';
import { Cpu, Terminal, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

interface ThinkingConsoleProps {
  thoughtSteps?: string[];
  isOnline: boolean;
}

export const ThinkingConsole: React.FC<ThinkingConsoleProps> = ({ thoughtSteps, isOnline }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  // Auto-expand when new thoughts arrive
  useEffect(() => {
    if (thoughtSteps && thoughtSteps.length > 0) {
      setIsExpanded(true);
    }
  }, [thoughtSteps]);

  if (!thoughtSteps || thoughtSteps.length === 0) return null;

  return (
    <div id="thinking-console" className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl shadow-indigo-950/10 overflow-hidden mb-6 transition-all duration-300">
      {/* Console Header */}
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center justify-between px-4 py-3 bg-slate-950/85 border-b border-slate-800/60 cursor-pointer select-none hover:bg-slate-950 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-indigo-500/10 rounded-lg">
            <Cpu size={16} className="text-indigo-400 animate-pulse" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-200 tracking-wide font-sans flex items-center gap-1.5 leading-none">
              ShopMate Engine Console
              {isOnline ? (
                <span className="inline-flex items-center gap-1 bg-green-500/10 text-green-400 text-[10px] px-1.5 py-0.5 rounded font-mono font-bold tracking-normal">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-ping" />
                  ONLINE AI
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-400 text-[10px] px-1.5 py-0.5 rounded font-mono font-bold tracking-normal">
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-full animate-pulse" />
                  LOCAL FRAMEWORK WORKING
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5 font-sans">Simulating natural-language rule execution & index query paths</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 text-slate-400 hover:text-slate-200 transition-colors">
          <Terminal size={14} className="opacity-60" />
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </div>

      {/* Console Lines */}
      {isExpanded && (
        <div className="p-4 bg-slate-900/90 font-mono text-[11px] leading-relaxed text-indigo-200 max-h-72 overflow-y-auto space-y-2 selection:bg-indigo-600 selection:text-white">
          {thoughtSteps.map((step, idx) => {
            // Apply some smart highlighting to logs
            let colorClass = "text-slate-300";
            if (step.includes("[Service Started]") || step.includes("[Connected]")) colorClass = "text-green-400 font-semibold";
            else if (step.includes("[NLP Tokenizer]")) colorClass = "text-blue-400";
            else if (step.includes("[Interpreter]")) colorClass = "text-indigo-300";
            else if (step.includes("[Offline Search]") || step.includes("[Registry Lookups]")) colorClass = "text-purple-300";
            else if (step.includes("[Optimizer]") || step.includes("[Specials Finder] font-medium")) colorClass = "text-amber-400";
            else if (step.includes("[Calculations]")) colorClass = "text-emerald-400";
            else if (step.includes("[Environment]")) colorClass = "text-slate-400";

            return (
              <div key={idx} className="flex gap-2 items-start animate-fadeIn border-l border-indigo-500/10 pl-2.5">
                <span className="text-indigo-500 select-none opacity-40">&gt;</span>
                <span className={colorClass}>{step}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
