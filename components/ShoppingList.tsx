
import React from 'react';
import { ShoppingListItem, AlternativeItem } from '../types';
import { Trash2, AlertTriangle, ArrowDown, Tag, Plus, Minus, Search, CornerDownRight, CreditCard, Percent } from 'lucide-react';
import { getGradientForBrand } from './CatalogBrowser';

interface Props {
  items: ShoppingListItem[];
  alternatives: AlternativeItem[];
  currency: string;
  onRemove: (id: string) => void;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onApplyAlternative: (alt: AlternativeItem) => void;
  onFindAlternatives: (id: string) => void;
}

const PriorityBadge = ({ level }: { level: string }) => {
  const colors = {
    essential: 'bg-red-100 text-red-800 border-red-200',
    high: 'bg-orange-100 text-orange-800 border-orange-200',
    normal: 'bg-blue-100 text-blue-800 border-blue-200',
    low: 'bg-gray-100 text-gray-800 border-gray-200',
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium uppercase ${colors[level as keyof typeof colors]}`}>
      {level}
    </span>
  );
};

const ConfidenceDot = ({ level }: { level: string }) => {
  const colors = {
    High: 'bg-green-500',
    Medium: 'bg-yellow-500',
    Low: 'bg-red-500',
  };
  return (
    <div className="flex items-center gap-1 text-[10px] text-gray-500" title={`Price Confidence: ${level}`}>
      <div className={`w-2 h-2 rounded-full ${colors[level as keyof typeof colors]}`} />
      <span>{level} Conf.</span>
    </div>
  );
};

export const ShoppingList: React.FC<Props> = ({ items, alternatives, currency, onRemove, onUpdateQuantity, onApplyAlternative, onFindAlternatives }) => {
  if (items.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        <Tag className="w-12 h-12 mx-auto mb-3 opacity-20" />
        <p>Your list is empty.</p>
        <p className="text-sm">Type below or use the browser to add items.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      {items.map((item) => {
        const itemAlts = alternatives.filter(a => a.forItemId === item.itemId);
        // Determine active price logic
        const isOnSpecial = item.specialPrice !== undefined && item.specialPrice < item.price;
        const displayPrice = isOnSpecial ? item.specialPrice! : item.price;
        const totalDisplayPrice = displayPrice * (item.quantity || 1);
        
        return (
          <div key={item.itemId} className="relative group">
            
            {/* Main Item Card */}
            <div className={`bg-white p-3 md:p-4 rounded-2xl shadow-sm border relative z-10 flex gap-3 md:gap-4 ${isOnSpecial ? 'border-rose-100 ring-1 ring-rose-50' : 'border-slate-100'}`}>
               
               {/* Logo Image with Fallback */}
               <div className="flex-shrink-0">
                  <div className={`w-10 h-10 md:w-12 md:h-12 rounded-xl overflow-hidden flex items-center justify-center relative select-none shadow-sm bg-gradient-to-br ${getGradientForBrand(item.brand || item.name)}`}>
                      {/* Fallback Initial */}
                      <span className="text-white font-black text-sm md:text-base absolute inset-0 flex items-center justify-center z-0 uppercase">
                          {(item.brand || item.name || '?')[0]}
                      </span>

                      {/* Image Layer */}
                      {(item.logoBase64 || item.logoUrl) && (
                          <img 
                             src={item.logoBase64 || item.logoUrl} 
                             alt={item.brand || item.name}
                             className="w-full h-full object-contain relative z-10 bg-white" 
                             onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                          />
                      )}
                  </div>
               </div>

              <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-1 md:mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1 mb-1">
                        <PriorityBadge level={item.priority} />
                        <span className="text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-wider">{item.category[item.category.length - 1]}</span>
                        {isOnSpecial && (
                            <span className="flex items-center gap-1 text-[9px] md:text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded-lg border border-rose-100">
                                {item.requiresLoyaltyCard ? <CreditCard size={10} /> : <Percent size={10} />}
                                {item.discountLabel || "Special"}
                            </span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-800 leading-tight truncate text-sm md:text-base">{item.name}</h3>
                    </div>
                    
                    <div className="text-right pl-2 md:pl-3">
                      {isOnSpecial ? (
                          <div className="flex flex-col items-end">
                             <div className="font-black text-base md:text-lg text-rose-600 leading-none">
                                {currency}{item.specialPrice?.toFixed(2)}
                             </div>
                             <div className="text-[9px] md:text-[10px] text-slate-400 line-through mt-0.5 font-medium">
                                {currency}{item.price.toFixed(2)}
                             </div>
                          </div>
                      ) : (
                          <div className="font-black text-base md:text-lg text-slate-900 leading-none">
                            {currency}{item.price.toFixed(2)}
                          </div>
                      )}
                      
                      {item.unitPrice && (
                        <div className="text-[9px] md:text-[10px] text-slate-400 font-medium mt-0.5">
                          {currency}{item.unitPrice.toFixed(2)} / unit
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quantity & Meta Row */}
                  <div className="flex justify-between items-center mt-2 md:mt-3">
                      <div className="flex items-center gap-2 md:gap-3">
                        <div className="flex items-center bg-slate-50 rounded-xl border border-slate-200 shadow-sm h-8 md:h-9 overflow-hidden">
                            <button 
                                onClick={(e) => { e.stopPropagation(); onUpdateQuantity(item.itemId, item.quantity - 1); }}
                                disabled={item.quantity <= 1}
                                className="px-3 md:px-2 h-full hover:bg-slate-100 text-slate-600 disabled:opacity-30 transition-colors border-r border-slate-200 flex items-center justify-center"
                                aria-label="Decrease quantity"
                            >
                                <Minus size={14} />
                            </button>
                            <span className="text-xs font-bold w-7 md:w-8 text-center text-slate-900 select-none flex items-center justify-center">{item.quantity}</span>
                            <button 
                                onClick={(e) => { e.stopPropagation(); onUpdateQuantity(item.itemId, item.quantity + 1); }}
                                className="px-3 md:px-2 h-full hover:bg-slate-100 text-slate-600 transition-colors border-l border-slate-200 flex items-center justify-center"
                                aria-label="Increase quantity"
                            >
                                <Plus size={14} />
                            </button>
                        </div>
                        
                        <div className="text-[9px] md:text-[10px] text-slate-500 flex items-center gap-1.5 leading-none font-bold uppercase tracking-wider">
                          {item.brand && <span className="text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded-lg border border-slate-200 hidden xs:inline-block">{item.brand}</span>}
                          {item.unit && <span>{item.unit}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                           {itemAlts.length === 0 && (
                             <button 
                                onClick={() => onFindAlternatives(item.itemId)}
                                className="flex items-center gap-1 text-[9px] md:text-[10px] text-indigo-600 font-bold uppercase tracking-wider hover:bg-indigo-50 px-2 md:px-3 py-1.5 rounded-xl transition-colors"
                              >
                                <Search size={14} />
                                <span className="hidden xs:inline">Find Cheaper</span>
                                <span className="xs:hidden">Cheaper</span>
                              </button>
                          )}
                          <button 
                            onClick={() => onRemove(item.itemId)}
                            className="text-slate-300 hover:text-rose-500 transition-colors p-2"
                            aria-label="Remove item"
                          >
                            <Trash2 size={18} />
                          </button>
                      </div>
                  </div>
              </div>
            </div>

            {/* Alternatives "Tree" View */}
            {itemAlts.length > 0 && (
              <div className="ml-10 pl-6 pt-2 pb-2 border-l-2 border-dashed border-gray-300 space-y-2 relative -mt-1">
                 {/* Visual Connector for first item to look seamless */}
                 {itemAlts.map((alt, idx) => (
                    <div 
                      key={`${alt.altItem.itemId}-${idx}`}
                      className="bg-green-50 rounded-xl p-3 flex items-center justify-between group cursor-pointer hover:bg-green-100 transition-all border border-green-100 shadow-sm relative"
                      onClick={() => onApplyAlternative(alt)}
                    >
                      {/* Tree Branch Connector */}
                      <div className="absolute -left-[26px] top-1/2 w-6 h-[2px] bg-gray-300 border-b border-dashed"></div>
                      <div className="absolute -left-[34px] top-1/2 -mt-2 text-gray-300 bg-gray-50 rounded-full p-0.5 z-0">
                         <CornerDownRight size={14} />
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                           <span className="text-xs font-bold text-green-700 bg-green-200 px-1.5 py-0.5 rounded">
                             Save {currency}{alt.savings.toFixed(2)}
                           </span>
                           <span className="text-[10px] text-green-600 font-medium">
                              ({alt.savingsPercent}% off)
                           </span>
                        </div>
                        <div className="font-medium text-gray-800 text-sm">{alt.altItem.name}</div>
                        {alt.altItem.brand && (
                           <div className="text-[10px] text-gray-500 uppercase font-semibold tracking-wide mt-0.5">
                              {alt.altItem.brand}
                           </div>
                        )}
                      </div>

                      <button className="text-xs bg-white text-green-700 px-3 py-1.5 rounded-lg shadow-sm border border-green-200 font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                        Swap Item
                      </button>
                    </div>
                 ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
