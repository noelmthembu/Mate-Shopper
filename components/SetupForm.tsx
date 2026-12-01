
import React, { useState, useEffect, useRef } from 'react';
import { Store, Wallet, MapPin, Search, Loader2, Download, Check, Wifi, WifiOff, Cloud, ArrowRight, AlertCircle, BookOpen } from 'lucide-react';
import { motion } from 'motion/react';
import { searchStores, generateStoreCatalog } from '../services/geminiService';
import { saveStoreCache, isStoreCached, getCachedStores, processCatalogImages } from '../services/storageService';
import { StoreSuggestion } from '../types';

interface Props {
  onSetup: (store: string, location: string, budget: number) => void;
  onOpenDocs?: () => void;
}

export const SetupForm: React.FC<Props> = ({ onSetup, onOpenDocs }) => {
  const [storeQuery, setStoreQuery] = useState('');
  const [budget, setBudget] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  
  // Search Results
  const [suggestions, setSuggestions] = useState<StoreSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  // Location
  const [location, setLocation] = useState<{lat: number, lng: number} | undefined>(undefined);
  
  // Selection State
  const [selectedStore, setSelectedStore] = useState<StoreSuggestion | null>(null);
  const [savedStores, setSavedStores] = useState<{name: string, location: string}[]>([]);
  
  // Downloading State (track multiple downloads)
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());
  
  const debounceTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialize
  useEffect(() => {
    refreshSavedStores();
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.log("Geolocation error", error);
        }
      );
    }
  }, []);

  const refreshSavedStores = () => {
    setSavedStores(getCachedStores());
  };

  const handleStoreInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setStoreQuery(val);

    if (debounceTimeout.current) clearTimeout(debounceTimeout.current);

    if (val.length > 2) {
      setIsSearching(true);
      debounceTimeout.current = setTimeout(async () => {
        const results = await searchStores(val, location);
        setSuggestions(results);
        setIsSearching(false);
      }, 250);
    } else {
      setSuggestions([]);
      setIsSearching(false);
    }
  };

  const handleDownload = async (store: StoreSuggestion, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent selection when clicking download
    const id = store.name + store.location;
    
    setFormError(null);
    setDownloadingIds(prev => new Set(prev).add(id));
    
    try {
        let cache = await generateStoreCatalog(store.name, store.location);
        saveStoreCache(cache);
        refreshSavedStores();

        // Process images for offline cache in background
        cache = await processCatalogImages(cache);
        saveStoreCache(cache);
        refreshSavedStores();
    } catch (err) {
        console.error(err);
        setFormError(`Failed to download ${store.name}. Please check connection.`);
    } finally {
        setDownloadingIds(prev => {
            const next = new Set(prev);
            next.delete(id);
            return next;
        });
    }
  };

  const handleSelectStore = (store: StoreSuggestion) => {
    setSelectedStore(store);
    // Auto-fill query for visual consistency if selected from list
    if (store.name !== storeQuery && suggestions.length === 0) {
        setStoreQuery(store.name);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalBudget = parseFloat(budget);

    if (finalBudget && selectedStore) {
      onSetup(selectedStore.name, selectedStore.location, finalBudget);
    } else if (finalBudget && storeQuery) {
        // Fallback manual entry
      onSetup(storeQuery, location ? 'My Location' : 'Unknown', finalBudget);
    }
  };

  const isSaved = (s: StoreSuggestion) => savedStores.some(saved => saved.name === s.name && saved.location === s.location);

  return (
    <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden relative">
      <div className="bg-indigo-600 p-8 text-white relative overflow-hidden">
        <div className="relative z-10">
          <h2 className="text-3xl font-black mb-2 flex items-center gap-3">
              <Cloud size={32} className="text-indigo-200" />
              Prepare Trip
          </h2>
          <p className="text-indigo-100 text-sm font-medium opacity-90">
              Search and download store data for offline use.
          </p>
        </div>
        {/* Decorative Circles */}
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-indigo-400/20 rounded-full blur-3xl" />
      </div>

      <div className="p-6 md:p-8 space-y-8">
        
        {/* Step 1: Search & Download */}
        <div className="space-y-4">
          <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">1. Find & Download Stores</label>
          
          {formError && (
            <div className="bg-rose-50 text-rose-700 p-3.5 rounded-xl border border-rose-100 flex items-center gap-2 text-xs font-bold leading-normal">
              <AlertCircle size={16} className="text-rose-500 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input
              type="text"
              className="w-full pl-12 pr-12 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-base text-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all placeholder-slate-400 font-medium"
              placeholder="Search stores (e.g. 'Checkers')"
              value={storeQuery}
              onChange={handleStoreInput}
            />
            {isSearching && (
              <div className="absolute right-4 top-1/2 -translate-y-1/2">
                <Loader2 className="animate-spin text-indigo-500" size={20} />
              </div>
            )}
          </div>

          {/* Results List */}
          {(suggestions.length > 0 || (savedStores.length > 0 && !storeQuery)) && (
            <div className="max-h-64 overflow-y-auto border border-slate-100 rounded-2xl bg-white shadow-inner custom-scrollbar">
               {suggestions.length > 0 ? (
                  // Search Results
                  suggestions.map((s, idx) => {
                    const saved = isSaved(s);
                    const id = s.name + s.location;
                    const loading = downloadingIds.has(id);
                    const isSelected = selectedStore?.name === s.name && selectedStore?.location === s.location;

                    return (
                        <div 
                           key={idx}
                           onClick={() => handleSelectStore(s)}
                           className={`p-4 border-b last:border-0 border-slate-50 flex items-center justify-between cursor-pointer transition-all ${isSelected ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
                        >
                            <div className="flex-1 min-w-0 pr-4">
                                <div className={`font-bold truncate ${isSelected ? 'text-indigo-700' : 'text-slate-900'}`}>{s.name}</div>
                                <div className="text-xs text-slate-500 truncate font-medium">{s.location}</div>
                            </div>

                            <div className="flex items-center gap-3">
                                {saved ? (
                                    <span className="text-[10px] flex items-center gap-1 text-green-600 font-black uppercase tracking-wider bg-green-50 px-2.5 py-1.5 rounded-lg border border-green-100">
                                        <Check size={12} />
                                        Saved
                                    </span>
                                ) : (
                                    <button 
                                        onClick={(e) => handleDownload(s, e)}
                                        disabled={loading}
                                        className="text-[10px] font-black uppercase tracking-wider bg-white border border-indigo-100 text-indigo-600 hover:bg-indigo-50 px-3 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-sm"
                                    >
                                        {loading ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                                        {loading ? 'Saving' : 'Download'}
                                    </button>
                                )}
                                {isSelected && <div className="w-2 h-2 bg-indigo-500 rounded-full shadow-lg shadow-indigo-200"></div>}
                            </div>
                        </div>
                    );
                  })
               ) : (
                   // Saved Stores List (Empty state or default view)
                   savedStores.map((s, idx) => {
                       const isSelected = selectedStore?.name === s.name && selectedStore?.location === s.location;
                       return (
                        <div 
                           key={`saved-${idx}`}
                           onClick={() => handleSelectStore({name: s.name, location: s.location})}
                           className={`p-4 border-b last:border-0 border-slate-50 flex items-center justify-between cursor-pointer transition-all ${isSelected ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
                        >
                            <div className="flex-1 min-w-0">
                                <div className={`font-bold truncate ${isSelected ? 'text-indigo-700' : 'text-slate-900'}`}>{s.name}</div>
                                <div className="text-xs text-slate-500 truncate font-medium">{s.location}</div>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-1 rounded-lg font-black uppercase tracking-wider">Offline Ready</span>
                                {isSelected && <div className="w-2 h-2 bg-indigo-500 rounded-full shadow-lg shadow-indigo-200"></div>}
                            </div>
                        </div>
                       );
                   })
               )}
            </div>
          )}
        </div>

        {/* Active Store Display (if selected) */}
        {selectedStore && (
            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5 flex items-center gap-4"
            >
                <div className="bg-white p-3 rounded-xl text-indigo-600 shadow-sm">
                    <Store size={24} />
                </div>
                <div>
                    <div className="text-[10px] text-indigo-600 font-black uppercase tracking-widest mb-1">Selected Store</div>
                    <div className="font-bold text-slate-900 leading-tight">{selectedStore.name}</div>
                    <div className="text-xs text-slate-500 font-medium mt-0.5">{selectedStore.location}</div>
                </div>
            </motion.div>
        )}

        {/* Step 2: Budget */}
        <div className={`space-y-4 transition-opacity duration-500 ${selectedStore ? 'opacity-100' : 'opacity-30'}`}>
           <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">2. Set Budget</label>
           <div className="relative">
             <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
             <input
               type="number"
               required
               min="1"
               className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-lg text-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 placeholder-slate-400 font-black"
               placeholder="Total Budget (e.g. 500)"
               value={budget}
               onChange={(e) => setBudget(e.target.value)}
               disabled={!selectedStore}
             />
           </div>
        </div>

        <button
          onClick={handleSubmit}
          disabled={!selectedStore || !budget}
          className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-black py-5 rounded-2xl transition-all shadow-xl shadow-indigo-100 flex items-center justify-center gap-3 text-lg uppercase tracking-widest"
        >
          <span>Start Shopping</span>
          <ArrowRight size={20} />
        </button>

        {onOpenDocs && (
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={onOpenDocs}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
            >
              <BookOpen size={14} />
              Read Technical Spec & Scraper Guide
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
