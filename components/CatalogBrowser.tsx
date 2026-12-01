
import React, { useState, useMemo, useEffect } from 'react';
import { StoreCache, ProductCatalogItem } from '../types';
import { Search, Plus, X, Carrot, Package, Snowflake, Sparkles, Heart, Coffee, ChevronRight, Tag, Store, Download, Loader2, CreditCard, Percent } from 'lucide-react';

export const getGradientForBrand = (brand: string) => {
  const gradients = [
    'from-indigo-500 to-purple-600',
    'from-sky-500 to-blue-600',
    'from-emerald-500 to-teal-600',
    'from-rose-500 to-pink-600',
    'from-amber-500 to-orange-600',
    'from-violet-500 to-fuchsia-600',
    'from-red-500 to-rose-600',
    'from-cyan-500 to-blue-600'
  ];
  let hash = 0;
  const str = brand || 'Shop';
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  cache: StoreCache | null;
  onAddItem: (item: ProductCatalogItem) => void;
  isOnline: boolean;
  storeName: string;
  isLoading: boolean;
  onLoadCatalog: () => void;
}

const CATEGORIES = [
  { id: 'Fresh & Perishables', icon: Carrot, label: 'Fresh & Perishables', color: 'text-green-600 bg-green-50' },
  { id: 'Pantry & Dry Goods', icon: Package, label: 'Pantry & Dry Goods', color: 'text-orange-600 bg-orange-50' },
  { id: 'Frozen & Bakery', icon: Snowflake, label: 'Frozen & Bakery', color: 'text-blue-600 bg-blue-50' },
  { id: 'Household & Cleaning', icon: Sparkles, label: 'Household & Cleaning', color: 'text-purple-600 bg-purple-50' },
  { id: 'Personal Care & Health', icon: Heart, label: 'Personal Care & Health', color: 'text-pink-600 bg-pink-50' },
  { id: 'Specialty & Miscellaneous', icon: Coffee, label: 'Specialty & Misc', color: 'text-teal-600 bg-teal-50' },
];

export const CatalogBrowser: React.FC<Props> = ({ isOpen, onClose, cache, onAddItem, isOnline, storeName, isLoading, onLoadCatalog }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>(CATEGORIES[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [addedItemIds, setAddedItemIds] = useState<Record<string, boolean>>({});

  // Debounce the heavy search filter to keep typing fluid and highly responsive
  useEffect(() => {
    if (!searchQuery) {
      setDebouncedSearchQuery('');
      return;
    }
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 150);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const handleAddClick = (item: ProductCatalogItem) => {
    onAddItem(item);
    
    // Set added transient state
    setAddedItemIds(prev => ({ ...prev, [item.id]: true }));
    
    // Clear after 1 second
    setTimeout(() => {
      setAddedItemIds(prev => ({ ...prev, [item.id]: false }));
    }, 1200);
  };

  const filteredItems = useMemo(() => {
    if (!cache) return [];
    
    let items = cache.products;

    // Filter by search matching name, brand, categories and tags
    if (debouncedSearchQuery) {
      const q = debouncedSearchQuery.toLowerCase();
      items = items.filter(i => 
        i.name.toLowerCase().includes(q) || 
        i.brand.toLowerCase().includes(q) ||
        (i.category && i.category.some(c => c.toLowerCase().includes(q))) ||
        (i.tags && i.tags.some(t => t.toLowerCase().includes(q)))
      );
    } else {
      // Filter by category only if not searching
      items = items.filter(i => i.category[0] === selectedCategory);
    }

    return items;
  }, [cache, selectedCategory, debouncedSearchQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 pb-16 lg:pb-0">
      
      {/* Header */}
      <div className="bg-white px-4 py-4 shadow-sm border-b border-slate-200 flex items-center gap-4">
        <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-400 hover:text-slate-600">
          <X size={24} />
        </button>
        <div className="flex-1 relative">
           <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
           <input 
             type="text" 
             placeholder="Search catalog..." 
             className="w-full bg-slate-100 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-base font-medium"
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
             disabled={!cache}
             autoFocus
           />
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        
        {/* Categories: Horizontal on Mobile, Vertical on Desktop */}
        {!searchQuery && cache && (
          <div className="flex md:flex-col overflow-x-auto md:overflow-y-auto bg-white border-b md:border-b-0 md:border-r border-slate-200 flex-shrink-0 custom-scrollbar scrollbar-hide">
             {CATEGORIES.map(cat => (
               <button
                 key={cat.id}
                 onClick={() => setSelectedCategory(cat.id)}
                 className={`flex flex-row md:flex-col items-center gap-3 md:gap-4 p-3 md:p-4 md:px-8 transition-all border-b-2 md:border-b-0 md:border-l-4 whitespace-nowrap min-w-max md:min-w-0 ${
                    selectedCategory === cat.id 
                    ? 'border-indigo-600 bg-indigo-50/50' 
                    : 'border-transparent hover:bg-slate-50'
                 }`}
               >
                 <div className={`p-2 md:p-2.5 rounded-xl shadow-sm ${cat.color}`}>
                   <cat.icon size={18} md:size={22} />
                 </div>
                 <span className={`text-[9px] md:text-sm font-black uppercase tracking-widest text-center md:text-left ${selectedCategory === cat.id ? 'text-indigo-900' : 'text-slate-400'}`}>
                    {cat.label}
                 </span>
               </button>
             ))}
          </div>
        )}

        {/* Product Grid / Empty State */}
        <div className="flex-1 overflow-y-auto p-3 md:p-8 bg-slate-50 custom-scrollbar">
          {!cache ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8">
               <div className="bg-white p-6 rounded-3xl mb-6 shadow-xl shadow-slate-200">
                   <Store size={48} className="text-slate-300" />
               </div>
               <h3 className="text-2xl font-black text-slate-900 mb-3 uppercase tracking-tighter">Catalog Not Available</h3>
               <p className="text-slate-500 max-w-xs mb-8 text-sm font-medium leading-relaxed">
                 {isOnline 
                    ? `Generate a product catalog for "${storeName}" to start browsing items. This works online and offline.` 
                    : `No offline data found for "${storeName}". Connect to the internet to load items.`}
               </p>
               
               {isOnline && (
                   <button 
                     onClick={onLoadCatalog}
                     disabled={isLoading}
                     className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 transition-all flex items-center gap-3 shadow-xl shadow-indigo-100 active:scale-95 transform"
                   >
                      {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} />}
                      {isLoading ? 'Generating' : 'Load Catalog'}
                   </button>
               )}
            </div>
          ) : (
            <>
              {searchQuery && (
                  <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6 px-1">
                      Search Results ({filteredItems.length})
                  </h2>
              )}
              
              {!searchQuery && (
                  <h2 className="text-xl font-black text-slate-900 mb-6 px-1 flex items-center gap-3 uppercase tracking-tighter">
                     {selectedCategory}
                     <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full uppercase tracking-wider">
                        {filteredItems.length} items
                     </span>
                  </h2>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-6">
                 {filteredItems.map(item => {
                    const hasImage = item.logoBase64 || item.logoUrl;
                    const isOnSpecial = item.specialPrice && item.specialPrice < item.price;
                    
                    return (
                    <div key={item.id} className="bg-white rounded-2xl md:rounded-3xl border border-slate-100 shadow-sm p-4 md:p-5 flex flex-col justify-between hover:shadow-xl hover:shadow-slate-200 transition-all relative overflow-hidden group">
                       
                       {/* Special Badge */}
                       {isOnSpecial && (
                           <div className="absolute top-0 right-0 bg-rose-600 text-white text-[9px] md:text-[10px] font-black px-2 md:px-3 py-1 md:py-1.5 rounded-bl-xl md:rounded-bl-2xl z-10 flex items-center gap-1 md:gap-1.5 uppercase tracking-wider shadow-lg">
                               {item.requiresLoyaltyCard && <CreditCard size={10} md:size={12} className="fill-current" />}
                               <span>SPECIAL</span>
                           </div>
                       )}

                       <div>
                          <div className="flex justify-between items-start mb-3 md:mb-4">
                             {/* Brand Logo or Name */}
                             <div className="flex items-center gap-2 md:gap-3">
                                {hasImage ? (
                                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center relative">
                                        <img 
                                            src={item.logoBase64 || item.logoUrl} 
                                            alt={item.brand} 
                                            className="w-full h-full object-contain bg-white z-10 relative"
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).style.display = 'none';
                                                (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                                            }}
                                        />
                                        <div className="hidden absolute inset-0 text-[10px] md:text-sm font-black text-white flex items-center justify-center select-none z-0">
                                            <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br ${getGradientForBrand(item.brand)}`}>
                                               {item.brand[0]}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className={`w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-gradient-to-br ${getGradientForBrand(item.brand)} flex items-center justify-center text-xs md:text-sm font-black text-white uppercase tracking-wider shadow-sm select-none`}>
                                        {item.brand[0]}
                                    </div>
                                )}
                                <div className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest truncate max-w-[80px] md:max-w-[100px]">
                                    {item.brand}
                                </div>
                             </div>
                             
                             {item.tags.includes('house_brand') && !isOnSpecial && (
                                <span className="text-[9px] md:text-[10px] text-amber-600 bg-amber-50 px-1.5 md:px-2 py-0.5 md:py-1 rounded-lg font-black uppercase tracking-wider border border-amber-100">House Brand</span>
                             )}
                          </div>
                          
                          <h3 className="font-bold text-slate-900 leading-tight mb-1 md:mb-2 text-base md:text-lg group-hover:text-indigo-600 transition-colors truncate">{item.name}</h3>
                          
                          {/* Discount Label */}
                          {isOnSpecial && item.discountLabel && (
                              <div className="text-[9px] md:text-[10px] text-rose-600 font-black mb-1 md:mb-2 flex items-center gap-1 md:gap-1.5 uppercase tracking-wider">
                                  <Percent size={10} md:size={12} />
                                  {item.discountLabel}
                              </div>
                          )}

                          <div className="flex items-center gap-1.5 md:gap-2 text-[9px] md:text-[10px] text-slate-400 mb-3 md:mb-4 font-bold uppercase tracking-widest">
                             <Tag size={10} md:size={12} className="text-slate-300" />
                             <span className="truncate">{item.category.slice(1).join(' › ') || item.category[0]}</span>
                          </div>
                       </div>
                       
                       <div className="flex items-end justify-between mt-1 md:mt-2 pt-3 md:pt-4 border-t border-slate-50">
                          <div>
                             {isOnSpecial ? (
                                 <div className="flex flex-col">
                                    <div className="flex items-baseline gap-1.5 md:gap-2">
                                        <div className="text-lg md:text-xl font-black text-rose-600 leading-none">R{item.specialPrice?.toFixed(2)}</div>
                                        <div className="text-[10px] md:text-xs text-slate-400 line-through font-medium">R{item.price.toFixed(2)}</div>
                                    </div>
                                 </div>
                             ) : (
                                <div className="text-lg md:text-xl font-black text-slate-900 leading-none">R{item.price.toFixed(2)}</div>
                             )}
                             <div className="text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1 md:mt-1.5">R{item.unitPrice?.toFixed(2)} / {item.unit?.replace(/\d+/g, '') || 'unit'}</div>
                          </div>
                          <button 
                            onClick={() => handleAddClick(item)}
                            className={`p-2.5 md:p-3 rounded-xl md:rounded-2xl transition-all flex items-center gap-1.5 md:gap-2 shadow-lg active:scale-95 transform border select-none ${
                              addedItemIds[item.id] 
                              ? 'bg-emerald-600 border-emerald-500 text-white shadow-emerald-100 scale-105' 
                              : 'bg-slate-900 border-slate-950 text-white hover:bg-indigo-600 hover:border-indigo-500 shadow-slate-100'
                            }`}
                          >
                            {addedItemIds[item.id] ? (
                              <>
                                <svg className="w-4 h-4 md:w-5 md:h-5 animate-bounce" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" stroke="white" />
                                </svg>
                                <span className="text-[10px] md:text-xs font-black uppercase tracking-widest pr-0.5 md:pr-1">Added!</span>
                              </>
                            ) : (
                              <>
                                <Plus size={18} md:size={20} />
                                <span className="text-[10px] md:text-xs font-black uppercase tracking-widest pr-0.5 md:pr-1">Add</span>
                              </>
                            )}
                          </button>
                       </div>
                    </div>
                    );
                 })}
                 
                 {filteredItems.length === 0 && (
                    <div className="col-span-full py-24 text-center text-slate-300">
                        <Package className="w-16 h-16 mx-auto mb-4 opacity-20" />
                        <p className="font-black uppercase tracking-widest text-sm">No items found</p>
                    </div>
                 )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
