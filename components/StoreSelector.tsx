import React, { useState, useEffect, useRef } from 'react';
import { StoreCache, StoreSuggestion } from '../types';
import { getCachedStores, deleteStoreCache, activateStoreCache, saveStoreCache, processCatalogImages } from '../services/storageService';
import { generateStoreCatalog, searchStores } from '../services/geminiService';
import { X, Search, MapPin, Download, Trash2, Check, Wifi, WifiOff, Loader2, Store, RefreshCw } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelectStore: (name: string, location: string) => void;
  currentStoreName: string;
  isOnline: boolean;
  onCatalogUpdated?: () => void;
}

export const StoreSelector: React.FC<Props> = ({ isOpen, onClose, onSelectStore, currentStoreName, isOnline, onCatalogUpdated }) => {
  const [view, setView] = useState<'list' | 'add'>('list');
  const [cachedStores, setCachedStores] = useState<{name: string, location: string, lastSynced: string}[]>([]);
  
  // Search State
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<StoreSuggestion[]>([]);
  const [isDownloading, setIsDownloading] = useState<string | null>(null); // Stores ID/Name of store being downloaded
  const [deleteConfirmKey, setDeleteConfirmKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleteTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadStores();
      setView('list');
      setQuery('');
      setSuggestions([]);
      setErrorMessage(null);
      setSuccessMessage(null);
      setDeleteConfirmKey(null);
    }
    return () => {
      if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
    }
  }, [isOpen]);

  const loadStores = () => {
    setCachedStores(getCachedStores());
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    
    if (val.length > 2) {
        setIsSearching(true);
        searchTimeout.current = setTimeout(async () => {
            const results = await searchStores(val); // Could pass location here if available
            setSuggestions(results);
            setIsSearching(false);
        }, 250);
    } else {
        setSuggestions([]);
    }
  };

  const handleDownloadStore = async (name: string, location: string) => {
    // Clear alerts
    setErrorMessage(null);
    setSuccessMessage(null);

    const isUpdate = cachedStores.some(s => s.name === name && s.location === location);
    setIsDownloading(name + location);
    try {
        let cache = await generateStoreCatalog(name, location);
        saveStoreCache(cache);
        loadStores();
        if (onCatalogUpdated) onCatalogUpdated();

        // Process images for offline cache
        cache = await processCatalogImages(cache);
        saveStoreCache(cache);
        if (onCatalogUpdated) onCatalogUpdated();
        setSuccessMessage(`Successfully ${isUpdate ? 'updated' : 'downloaded'} offline catalog for ${name}!`);
        setTimeout(() => setSuccessMessage(null), 4000);
    } catch (e) {
        console.error("Failed to download", e);
        setErrorMessage("Failed to download store data. Please try again.");
    } finally {
        setIsDownloading(null);
    }
  };

  const handleDelete = (name: string, location: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMessage(null);
    setSuccessMessage(null);

    const key = name + location;
    if (deleteConfirmKey !== key) {
        // First click - ask for confirmation inline
        setDeleteConfirmKey(key);
        if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
        deleteTimeoutRef.current = setTimeout(() => {
            setDeleteConfirmKey(null);
        }, 4000); // 4 seconds to confirm
        return;
    }

    // Second click - proceed with delete
    if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
    setDeleteConfirmKey(null);
    
    try {
        deleteStoreCache(name, location);
        loadStores();
        if (onCatalogUpdated) onCatalogUpdated();
        setSuccessMessage(`Removed offline catalog for ${name}.`);
        setTimeout(() => setSuccessMessage(null), 3000);
    } catch (e) {
        console.error("Failed to delete", e);
        setErrorMessage("Failed to delete store cache.");
    }
  };

  const handleSelect = (name: string, location: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const success = activateStoreCache(name, location);
    if (success) {
        onSelectStore(name, location);
        onClose();
    } else {
        setErrorMessage("Could not load store data.");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative bg-white rounded-t-3xl md:rounded-3xl shadow-2xl w-full max-w-md overflow-hidden max-h-[90vh] md:max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-indigo-50/50">
          <h2 className="font-black text-indigo-900 flex items-center gap-2 uppercase tracking-widest text-sm">
            <Store size={20} className="text-indigo-600" />
            {view === 'list' ? 'My Stores' : 'Add New Store'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-white rounded-xl text-slate-400 hover:text-slate-600 transition-all shadow-sm">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {errorMessage && (
            <div className="mb-4 bg-rose-50 text-rose-700 p-3.5 rounded-xl border border-rose-100 flex items-center gap-2 text-xs font-bold leading-normal">
              <AlertCircle size={16} className="text-rose-500 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="mb-4 bg-emerald-50 text-emerald-800 p-3.5 rounded-xl border border-emerald-100 flex items-center gap-2 text-xs font-bold leading-normal">
              <Check size={16} className="text-emerald-500 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}
          
          {view === 'list' ? (
            <div className="space-y-4">
               {cachedStores.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <WifiOff className="mx-auto mb-4 opacity-20" size={48} />
                  <p className="font-bold">No offline stores saved.</p>
                  <p className="text-xs mt-1">Download store data to shop without internet.</p>
                </div>
              ) : (
                cachedStores.map((store) => {
                  const isActive = store.name === currentStoreName;
                  const key = store.name + store.location;
                  const isBusy = isDownloading === key;
                  const isConfirmingDelete = deleteConfirmKey === key;

                  return (
                    <div 
                      key={key}
                      onClick={() => handleSelect(store.name, store.location)}
                      className={`relative border-2 rounded-2xl p-4 cursor-pointer transition-all ${isActive ? 'bg-indigo-50 border-indigo-200 shadow-lg shadow-indigo-100' : 'bg-white border-slate-100 hover:border-indigo-100'}`}
                    >
                      <div className="flex justify-between items-start">
                        <div className="min-w-0 flex-1 pr-4">
                           <div className="font-black text-slate-900 flex items-center gap-2 min-w-0">
                             <span className="truncate block font-black text-slate-900 leading-tight">{store.name}</span>
                             {isActive && <span className="shrink-0 text-[10px] bg-indigo-600 text-white px-2 py-0.5 rounded-full font-black uppercase tracking-wider">Active</span>}
                           </div>
                           <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-1 font-medium truncate">
                             <MapPin size={12} className="text-slate-400" /> {store.location}
                           </div>
                           <div className="text-[10px] text-slate-400 mt-3 font-bold uppercase tracking-wider">
                             Synced: {new Date(store.lastSynced).toLocaleDateString()}
                           </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isOnline && !isConfirmingDelete && (
                             <button 
                               onClick={(e) => { e.stopPropagation(); handleDownloadStore(store.name, store.location); }}
                               disabled={isBusy}
                               className="p-2.5 text-indigo-600 hover:bg-slate-50 rounded-xl transition-all shadow-sm border border-transparent hover:border-indigo-100 hover:scale-105 active:scale-95 duration-200"
                               title="Update Data"
                             >
                               {isBusy ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
                             </button>
                          )}
                          <button 
                            onClick={(e) => handleDelete(store.name, store.location, e)}
                            className={`p-2.5 rounded-xl transition-all flex items-center gap-1 text-xs font-bold leading-none ${
                               isConfirmingDelete 
                                 ? 'bg-rose-600 text-white hover:bg-rose-700 animate-pulse px-3 py-2 text-[10px] uppercase tracking-wider shadow-md shadow-rose-200 hover:scale-105 active:scale-95 duration-200' 
                                 : 'text-slate-300 hover:text-rose-500 hover:bg-rose-50 hover:scale-105 active:scale-95 duration-200'
                            }`}
                            title={isConfirmingDelete ? "Confirm Deletion" : "Delete offline store"}
                          >
                            <Trash2 size={18} />
                            {isConfirmingDelete && <span>Delete?</span>}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              
              {isOnline ? (
                <button 
                    onClick={() => setView('add')}
                    className="w-full py-4 border-2 border-dashed border-slate-200 hover:border-indigo-300 hover:text-indigo-600 rounded-2xl text-slate-500 font-extrabold uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2 mt-6 cursor-pointer hover:scale-[1.01] active:scale-[0.99] duration-200 bg-white"
                >
                    <Download size={18} />
                    Add Store for Offline
                </button>
              ) : (
                <div className="text-[10px] font-black uppercase tracking-widest text-center text-slate-400 bg-slate-50 p-3 rounded-xl mt-6">
                  Connect to internet to add new stores.
                </div>
              )}
            </div>
          ) : (
            // Add Mode
            <div className="space-y-6">
               <div className="relative">
                 <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                 <input 
                   type="text"
                   autoFocus
                   placeholder="Search store name..."
                   className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-indigo-500/20 font-bold"
                   value={query}
                   onChange={handleSearch}
                 />
                 {isSearching && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-indigo-500" size={20} />}
               </div>

               <div className="space-y-3">
                 {suggestions.map((s, idx) => {
                    const isCached = cachedStores.some(cs => cs.name === s.name && cs.location === s.location);
                    const isBusy = isDownloading === (s.name + s.location);
                    
                    return (
                        <button
                          key={idx}
                          onClick={() => handleDownloadStore(s.name, s.location)}
                          disabled={!!isDownloading}
                          className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-center justify-between group shadow-sm ${
                            isCached ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-100 hover:border-indigo-300'
                          }`}
                        >
                          <div className="min-w-0 flex-1 pr-4">
                            <div className="font-black text-slate-900 truncate leading-tight">{s.name}</div>
                            <div className="text-xs text-slate-500 font-medium truncate mt-0.5">{s.location}</div>
                          </div>
                          
                          <div className={`flex items-center gap-2 text-[10px] font-black uppercase tracking-wider px-3 py-2 rounded-xl transition-all shadow-sm ${
                            isBusy ? 'bg-slate-100 text-slate-500' :
                            isCached ? 'bg-green-600 text-white' : 
                            'bg-indigo-600 text-white hover:bg-indigo-700'
                          }`}>
                             {isBusy ? (
                                <>
                                    <Loader2 className="animate-spin" size={14} />
                                    <span className="hidden sm:inline">Saving</span>
                                </>
                              ) : isCached ? (
                                <>
                                    <Check size={14} />
                                    <span className="hidden sm:inline">Saved</span>
                                </>
                              ) : (
                                <>
                                    <Download size={14} />
                                    <span>Save</span>
                                </>
                              )}
                          </div>
                        </button>
                    );
                 })}
                 {query.length > 2 && !isSearching && suggestions.length === 0 && (
                    <div className="text-center text-slate-400 py-8 text-sm font-bold">No stores found.</div>
                 )}
               </div>

               <button onClick={() => setView('list')} className="text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 w-full text-center mt-4 py-2">
                 Back to My Stores
               </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};