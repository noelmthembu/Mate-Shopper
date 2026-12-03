
import React, { useState, useEffect, useRef } from 'react';
import { ShoppingList } from './components/ShoppingList';
import { BudgetOverview } from './components/BudgetOverview';
import { SetupForm } from './components/SetupForm';
import { StoreSelector } from './components/StoreSelector';
import { ReconciliationModal } from './components/ReconciliationModal';
import { CatalogBrowser } from './components/CatalogBrowser';
import { SplashScreen } from './components/SplashScreen';
import { MobileNav } from './components/MobileNav';
import { DocsGuideModal } from './components/DocsGuideModal';
import { ThinkingConsole } from './components/ThinkingConsole';
import { motion, AnimatePresence } from 'motion/react';
import { loadCurrentList, saveCurrentList, createInitialState, saveStoreCache, loadActiveStoreCache, hasOfflineData, isStoreCached, processCatalogImages, loadStoreCache } from './services/storageService';
import { processUserRequest, generateStoreCatalog, reconcileListPrices } from './services/geminiService';
import { processOfflineRequest } from './services/offlineService';
import { ShoppingListSummary, AlternativeItem, ReconciliationResult, ProductCatalogItem, ShoppingListItem, StoreCache } from './types';
import { Send, Sparkles, AlertCircle, Loader2, Wifi, WifiOff, Download, Check, Store, RefreshCw, LayoutGrid, PieChart, BookOpen } from 'lucide-react';

const App: React.FC = () => {
  const [summary, setSummary] = useState<ShoppingListSummary>(createInitialState());
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState('list');
  
  // Catalog State
  const [catalog, setCatalog] = useState<StoreCache | null>(null);
  const [isCurrentStoreCached, setIsCurrentStoreCached] = useState(false);

  // Modal States
  const [isStoreSelectorOpen, setIsStoreSelectorOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isDocsOpen, setIsDocsOpen] = useState(false);
  
  // Reconciliation State
  const [reconciliationResult, setReconciliationResult] = useState<ReconciliationResult | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);

  // Toast Notification State
  const [toasts, setToasts] = useState<{ id: string; message: string; type: string }[]>([]);

  const showToast = (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
    const id = Date.now().toString() + Math.random().toString().slice(2, 6);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  };

  // Monitor Network Status
  useEffect(() => {
    const handleOnline = async () => {
        setIsOnline(true);
        // Trigger Reconciliation if we have offline/low-confidence items
        if (summary.items.some(i => i.priceSource === 'local_cache' || i.priceSource === 'user_input')) {
            await handleReconciliationCheck();
        }
    };
    
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [summary]);

  // Load from local storage on mount
  useEffect(() => {
    const loaded = loadCurrentList();
    if (loaded) {
      setSummary(loaded);
    }
  }, []);

  // Persistence Effect: Save summary changes
  useEffect(() => {
    if (summary.store.name) {
      saveCurrentList(summary);
    }
  }, [summary]);

  // Catalog Sync Effect: Load cache or Auto-generate
  useEffect(() => {
    if (!summary.store.name) return;

    // 1. Try to load existing cache
    const cache = loadStoreCache(summary.store.name, summary.store.location);
    setCatalog(cache);
    setIsCurrentStoreCached(!!cache);

    // 2. Auto-generate if missing, online, and not already doing so
    if (!cache && isOnline && !isDownloading && !isLoading) {
        performCatalogGeneration(summary.store.name, summary.store.location, true);
    }
  }, [summary.store.name, summary.store.location, isOnline]);

  const handleReconciliationCheck = async () => {
      if (isReconciling) return;
      
      try {
          setIsReconciling(true);
          const result = await reconcileListPrices(summary);
          
          if (result.changes.length > 0) {
              setReconciliationResult(result);
          } else {
              // No changes, but we should silently update to set fields to 'store_api'/'verified'
              setSummary(result.newSummary);
          }
      } catch (e) {
          console.error("Reconciliation failed", e);
      } finally {
          setIsReconciling(false);
      }
  };

  const handleConfirmReconciliation = () => {
      if (reconciliationResult) {
          setSummary(reconciliationResult.newSummary);
          setReconciliationResult(null);
      }
  };

  const handleCancelReconciliation = () => {
      setReconciliationResult(null);
  };

  const handleSetup = async (store: string, location: string, budget: number) => {
    setIsLoading(true);
    // Initialize AI with setup context
    const initialPrompt = `I'm at ${store} in ${location}. My budget is ZAR${budget}. Reset the list to be empty but keep store and budget.`;
    try {
      const newSummary = await processUserRequest(summary, initialPrompt);
      setSummary(newSummary);
      setError(null);
    } catch (err: any) {
      setError(err?.message || "Failed to initialize with AI. Please check your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectStore = (name: string, location: string) => {
    // When switching stores via selector, we update the summary store details
    // The Catalog Sync Effect will handle loading/generating data
    setSummary(prev => ({
        ...prev,
        store: { name, location }
    }));
  };

  const reloadCatalog = () => {
    if (summary.store.name) {
      const cache = loadStoreCache(summary.store.name, summary.store.location);
      setCatalog(cache);
      setIsCurrentStoreCached(!!cache);
    }
  };

  const performCatalogGeneration = async (storeName: string, location: string, isAuto = false) => {
    if (!isOnline) return;

    setIsDownloading(true);
    setDownloadStatus(isAuto ? 'Auto-generating store catalog...' : 'Generating store catalog...');
    
    try {
        setDownloadStatus('Fetching items...');
        
        // Single optimized call for super-fast retrieval
        const result = await generateStoreCatalog(storeName, location);
        
        let cache: StoreCache = {
            storeName,
            location,
            lastSynced: new Date().toISOString(),
            products: result.products || []
        };
        
        // Immediate UI Update (Online use)
        setCatalog(cache);
        setIsCurrentStoreCached(true);
        saveStoreCache(cache); // Save initial text-only version

        setDownloadStatus('Caching brand images...');
        // Background process to get Base64 images for offline
        cache = await processCatalogImages(cache);
        
        // Final Save with images
        saveStoreCache(cache);
        setCatalog(cache); // Update with images
        setError(null);
    } catch (e: any) {
        console.error("Failed to download", e);
        setError(e?.message || "Failed to download store data. Please try again.");
    } finally {
        setIsDownloading(false);
        setDownloadStatus('');
    }
  };

  // Wrapper for manual button click
  const handleManualDownload = () => {
      if (summary.store.name) {
          performCatalogGeneration(summary.store.name, summary.store.location, false);
      }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim() || isLoading) return;

    const prompt = userInput;
    setUserInput('');
    setIsLoading(true);
    setError(null);

    try {
      let newSummary: ShoppingListSummary;

      if (isOnline) {
          // Online: Use Gemini
          newSummary = await processUserRequest(summary, prompt);
      } else {
          // Offline: Use Local Logic
          const cache = loadActiveStoreCache();
          if (!cache) {
              throw new Error("No offline data available for this store. Please connect to internet to download it.");
          }
          // Verify cache matches current store
          if (cache.storeName !== summary.store.name) {
             throw new Error(`Offline data is for ${cache.storeName}, but you are at ${summary.store.name}. Switch stores in the menu.`);
          }

          newSummary = await processOfflineRequest(summary, prompt, cache);
      }
      
      // Determine list changes for toast notifications
      if (newSummary.items.length > summary.items.length) {
          const addedCount = newSummary.items.length - summary.items.length;
          const lastAdded = newSummary.items[newSummary.items.length - 1];
          showToast(addedCount === 1 
              ? `Added ${lastAdded.name} to list!` 
              : `Added ${addedCount} items to list!`
          );
      } else if (newSummary.items.length < summary.items.length) {
          showToast("Item removed from list.", "info");
      } else {
          showToast("List updated!");
      }

      setSummary(newSummary);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to process request. Try again.");
      setUserInput(prompt); // Restore input
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddItemFromCatalog = (product: ProductCatalogItem) => {
    const newItem: ShoppingListItem = {
        itemId: product.id + Date.now(), // Ensure unique ID even if adding duplicate
        name: product.name,
        brand: product.brand,
        quantity: 1,
        unit: product.unit,
        category: product.category,
        priority: 'normal',
        price: product.price,
        unitPrice: product.unitPrice,
        currency: 'R',
        priceSource: 'local_cache',
        priceConfidence: 'Medium', // Because it's from cache, not live API check for *today*
        lastUpdated: new Date().toISOString(),
        logoUrl: product.logoUrl,
        logoBase64: product.logoBase64,
        specialPrice: product.specialPrice,
        discountLabel: product.discountLabel,
        requiresLoyaltyCard: product.requiresLoyaltyCard
    };

    const newItems = [...summary.items, newItem];
    // Calculate new subtotal using special price if available
    const newSubtotal = newItems.reduce((sum, item) => {
        const effectivePrice = (item.specialPrice !== undefined && item.specialPrice < item.price) ? item.specialPrice : item.price;
        return sum + (effectivePrice * (item.quantity || 1)); // Correctly handle item quantity in total
    }, 0);
    
    // Simple state update logic
    const updatedSummary: ShoppingListSummary = {
        ...summary,
        items: newItems,
        subtotal: newSubtotal,
        remaining: summary.budget - newSubtotal,
        thresholdState: (newSubtotal / summary.budget) >= 0.95 ? 'critical' : (newSubtotal / summary.budget) >= 0.8 ? 'warning' : 'ok'
    };
    
    setSummary(updatedSummary);
    showToast(`Added ${product.brand ? product.brand + ' ' : ''}${product.name} to list!`);
  };

  const handleRemoveItem = async (itemId: string) => {
    const itemToRemove = summary.items.find(i => i.itemId === itemId);
    if (!itemToRemove) return;

    const newItems = summary.items.filter(i => i.itemId !== itemId);
    
    // Recalculate subtotal
    const newSubtotal = newItems.reduce((sum, item) => {
        const effectivePrice = (item.specialPrice !== undefined && item.specialPrice < item.price) ? item.specialPrice : item.price;
        return sum + (effectivePrice * (item.quantity || 1));
    }, 0);
    
    const updatedSummary: ShoppingListSummary = {
        ...summary,
        items: newItems,
        subtotal: newSubtotal,
        remaining: summary.budget - newSubtotal,
        thresholdState: (newSubtotal / summary.budget) >= 0.95 ? 'critical' : (newSubtotal / summary.budget) >= 0.8 ? 'warning' : 'ok'
    };
    setSummary(updatedSummary);
  };

  const handleUpdateQuantity = (itemId: string, newQuantity: number) => {
    if (newQuantity < 1) return;

    const item = summary.items.find(i => i.itemId === itemId);
    if (!item) return;

    const newItems = summary.items.map(i => {
        if (i.itemId === itemId) {
            return { ...i, quantity: newQuantity };
        }
        return i;
    });

    const newSubtotal = newItems.reduce((sum, item) => {
        const effectivePrice = (item.specialPrice !== undefined && item.specialPrice < item.price) ? item.specialPrice : item.price;
        return sum + (effectivePrice * (item.quantity || 1));
    }, 0);

    const updatedSummary: ShoppingListSummary = {
        ...summary,
        items: newItems,
        subtotal: newSubtotal,
        remaining: summary.budget - newSubtotal,
        thresholdState: (newSubtotal / summary.budget) >= 0.95 ? 'critical' : (newSubtotal / summary.budget) >= 0.8 ? 'warning' : 'ok'
    };
    setSummary(updatedSummary);
  };

  const handleApplyAlternative = (alt: AlternativeItem) => {
    const newItems = summary.items.map(item => {
        if (item.itemId === alt.forItemId) {
            return alt.altItem;
        }
        return item;
    });

    // Update totals
    const diff = alt.savings; // Expected positive number
    const newSubtotal = summary.subtotal - diff;

    const updatedSummary: ShoppingListSummary = {
        ...summary,
        items: newItems,
        subtotal: newSubtotal,
        remaining: summary.remaining + diff,
        thresholdState: (newSubtotal / summary.budget) >= 0.95 ? 'critical' : (newSubtotal / summary.budget) >= 0.8 ? 'warning' : 'ok',
        // Remove the used alternative
        alternatives: summary.alternatives.filter(a => a.forItemId !== alt.forItemId)
    };
    setSummary(updatedSummary);
  };

  const handleFindAlternatives = async (itemId: string) => {
    const item = summary.items.find(i => i.itemId === itemId);
    if (!item || isLoading) return;

    setIsLoading(true);
    setError(null);
    
    // Explicit prompt as requested
    const prompt = `Find and suggest up to 3 cheaper alternatives for '${item.name}', prioritizing same-store options.`;

    try {
        if (isOnline) {
             const newSummary = await processUserRequest(summary, prompt);
             setSummary(newSummary);
        } else {
             const cache = loadActiveStoreCache();
             if (cache && cache.storeName === summary.store.name) {
                 const newSummary = await processOfflineRequest(summary, prompt, cache);
                 setSummary(newSummary);
             } else {
                 setError("Offline data missing or mismatch. Please check your store settings.");
             }
        }
    } catch (err) {
        console.error(err);
        setError("Failed to find alternatives. Try again.");
    } finally {
        setIsLoading(false);
    }
  };

  const isSetup = summary.store.name !== '' && summary.budget > 0;

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-32 md:pb-64">
        {/* Header */}
        <header className="bg-indigo-700 text-white p-4 shadow-lg sticky top-0 z-30">
            <div className="max-w-5xl mx-auto flex justify-between items-center">
                <div className="flex items-center gap-2">
                    <div className="bg-white p-1.5 rounded-lg shadow-sm">
                        <Sparkles className="text-indigo-600 w-5 h-5" />
                    </div>
                    <h1 className="text-xl font-bold tracking-tight">ShopMate</h1>
                </div>
                
                <div className="flex items-center gap-3">
                    {/* Docs & Spec Button */}
                    <button
                        onClick={() => setIsDocsOpen(true)}
                        className="flex items-center gap-1.5 bg-indigo-600 hover:bg-slate-900 border border-slate-500/20 active:scale-95 duration-200 px-3 py-1.5 rounded-xl text-xs font-bold leading-normal transition-all cursor-pointer text-indigo-100 hover:text-white"
                        title="View System Specifications & AI Scraper guides"
                    >
                        <BookOpen size={14} className="text-indigo-200" />
                        <span className="hidden xs:inline">Docs & Spec</span>
                        <span className="xs:hidden">Docs</span>
                    </button>

                    {/* Offline/Online Indicator */}
                    <div className="flex items-center gap-1.5 bg-indigo-800/50 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                        {isOnline ? (
                            <>
                                <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                                <span className="hidden xs:inline">Online</span>
                            </>
                        ) : (
                            <>
                                <div className="w-1.5 h-1.5 bg-red-400 rounded-full" />
                                <span className="hidden xs:inline">Offline</span>
                            </>
                        )}
                    </div>

                    {/* Store Toggle - Desktop */}
                    {isSetup && (
                       <button 
                         onClick={() => setIsStoreSelectorOpen(true)}
                         className="hidden md:flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-xl transition-all text-left border border-indigo-500/30"
                       >
                           <Store size={16} className="text-indigo-200" />
                           <div className="text-xs">
                               <div className="font-bold text-white max-w-[120px] truncate">{summary.store.name}</div>
                           </div>
                       </button>
                    )}
                </div>
            </div>
        </header>

        <main className="max-w-5xl mx-auto p-4 md:p-6 pb-40 md:pb-64">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Main Content */}
                <div className={`lg:col-span-8 ${activeTab !== 'list' && activeTab !== 'catalog' ? 'hidden lg:block' : ''}`}>
                    {/* Setup / Welcome */}
                    {!isSetup && !isLoading && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                        >
                            <SetupForm onSetup={handleSetup} onOpenDocs={() => setIsDocsOpen(true)} />
                        </motion.div>
                    )}

                    {/* Offline Data Prompt/Banner */}
                    {isSetup && isOnline && (
                        <div className="mb-6 flex items-center justify-between bg-white border border-slate-200 p-3 md:p-4 rounded-2xl shadow-sm">
                            <div className="flex items-center gap-2 md:gap-3">
                                <div className={`p-2 md:p-2.5 rounded-xl ${isCurrentStoreCached ? 'bg-green-50 text-green-600' : 'bg-indigo-50 text-indigo-600'}`}>
                                    {isCurrentStoreCached ? <Check size={18} /> : <Download size={18} />}
                                </div>
                                <div>
                                    <div className="font-bold text-slate-900 text-sm md:text-base">{isCurrentStoreCached ? "Offline Ready" : "Store Catalog"}</div>
                                    <div className="text-[10px] md:text-xs text-slate-500 font-medium">
                                        {isCurrentStoreCached ? "Catalog synced & saved." : `Syncing with ${summary.store.name}...`}
                                    </div>
                                </div>
                            </div>
                            <button 
                                onClick={() => handleManualDownload()}
                                disabled={isDownloading}
                                className={`flex items-center gap-1.5 md:gap-2 text-[10px] md:text-xs px-3 md:px-4 py-1.5 md:py-2 rounded-xl transition-all font-bold uppercase tracking-wider ${
                                    isCurrentStoreCached 
                                    ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' 
                                    : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200'
                                }`}
                            >
                                {isDownloading ? <Loader2 className="animate-spin" size={12} /> : isCurrentStoreCached ? <RefreshCw size={12} /> : <Download size={12} />}
                                <span className="hidden xs:inline">{isDownloading ? "Syncing" : isCurrentStoreCached ? "Update" : "Download"}</span>
                                <span className="xs:hidden">{isDownloading ? "..." : isCurrentStoreCached ? "Sync" : "Get"}</span>
                            </button>
                        </div>
                    )}

                    {/* Error Banner */}
                    {error && (
                        <motion.div 
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="bg-red-50 text-red-700 p-4 rounded-2xl border border-red-100 mb-6 flex items-center gap-3 text-sm font-medium"
                        >
                            <AlertCircle size={20} />
                            {error}
                        </motion.div>
                    )}

                    {/* Main List */}
                    {isSetup && (
                        <div className={activeTab === 'list' ? 'block' : 'hidden lg:block'}>
                            <ThinkingConsole thoughtSteps={summary.thoughtSteps} isOnline={isOnline} />
                            <ShoppingList 
                                items={summary.items} 
                                alternatives={summary.alternatives}
                                currency="R"
                                onRemove={handleRemoveItem}
                                onUpdateQuantity={handleUpdateQuantity}
                                onApplyAlternative={handleApplyAlternative}
                                onFindAlternatives={handleFindAlternatives}
                            />
                        </div>
                    )}
                </div>

                {/* Right Column: Desktop Sidebar / Mobile Tabs */}
                <div className={`lg:col-span-4 space-y-6 ${activeTab === 'list' ? 'hidden lg:block' : ''}`}>
                    {isSetup && (
                        <div className={`bg-white p-6 rounded-2xl border border-slate-200 shadow-sm sticky top-24 ${activeTab === 'budget' ? 'block' : 'hidden lg:block'}`}>
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <PieChart size={20} className="text-indigo-600" />
                                Budget Overview
                            </h2>
                            <BudgetOverview summary={summary} isSidebar={true} />
                        </div>
                    )}
                    
                    {isSetup && (
                        <div className={`bg-white p-6 rounded-2xl border border-slate-200 shadow-sm ${activeTab === 'store' ? 'block' : 'hidden lg:block'}`}>
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Store size={20} className="text-indigo-600" />
                                Store Info
                            </h2>
                            <div className="space-y-4">
                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Current Store</div>
                                    <div className="font-bold text-slate-900">{summary.store.name}</div>
                                    <div className="text-sm text-slate-500">{summary.store.location}</div>
                                </div>
                                <button 
                                    onClick={() => setIsStoreSelectorOpen(true)}
                                    className="w-full py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-sm hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
                                >
                                    <RefreshCw size={16} />
                                    Switch Store
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

             {/* Loading State Overlay */}
             {isLoading && (
                <div className="fixed inset-0 bg-white/50 backdrop-blur-sm z-40 flex flex-col items-center justify-center">
                    <div className="bg-white p-6 rounded-2xl shadow-xl flex flex-col items-center">
                        <Loader2 className="animate-spin text-indigo-600 mb-3" size={32} />
                        <p className="text-gray-600 font-medium">{isOnline ? "ShopMate is thinking..." : "Processing offline..."}</p>
                    </div>
                </div>
            )}

            {/* Downloading State Overlay */}
            {isDownloading && (
                <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
                    <div className="bg-white p-6 rounded-2xl shadow-xl flex flex-col items-center border border-gray-100">
                        <Loader2 className="animate-spin text-indigo-600 mb-3" size={32} />
                        <h3 className="text-lg font-bold text-gray-800">Syncing Store Catalog</h3>
                        <p className="text-gray-500 text-sm mt-1">{downloadStatus || "Please wait..."}</p>
                    </div>
                </div>
            )}
            
            {/* Reconciliation Overlay */}
            {isReconciling && !reconciliationResult && (
                 <div className="fixed inset-0 bg-white/50 backdrop-blur-sm z-40 flex flex-col items-center justify-center">
                    <div className="bg-indigo-50 p-6 rounded-2xl shadow-xl flex flex-col items-center border border-indigo-100">
                        <RefreshCw className="animate-spin text-indigo-600 mb-3" size={32} />
                        <p className="text-indigo-900 font-medium">Reconnecting... Checking latest prices.</p>
                    </div>
                </div>
            )}

            {/* Reconciliation Modal */}
            {reconciliationResult && (
                <ReconciliationModal 
                    result={reconciliationResult}
                    currency="R"
                    onConfirm={handleConfirmReconciliation}
                    onCancel={handleCancelReconciliation}
                />
            )}

            {/* Actionable Toast Stack */}
            <div className="fixed top-20 right-4 md:top-6 md:right-6 md:translate-x-0 z-[120] flex flex-col gap-3 w-[280px] md:w-full md:max-w-sm pointer-events-none">
                <AnimatePresence>
                    {toasts.map((toast) => (
                        <motion.div
                            key={toast.id}
                            initial={{ opacity: 0, y: -20, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -10, scale: 0.95 }}
                            transition={{ type: "spring", stiffness: 350, damping: 25 }}
                            className="bg-slate-950 border border-slate-800 text-white rounded-2xl p-4 shadow-xl shadow-slate-950/40 flex items-center justify-between gap-4 pointer-events-auto cursor-pointer border border-white/5 active:scale-95 transform transition-all"
                            onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                        >
                            <div className="flex items-center gap-3">
                                <div className="bg-emerald-500/10 text-emerald-400 p-1.5 rounded-lg border border-emerald-500/20">
                                    <Check size={16} />
                                </div>
                                <span className="text-sm font-bold tracking-tight text-slate-200">{toast.message}</span>
                            </div>
                            <span className="text-slate-500 hover:text-slate-300 text-[10px] font-black uppercase tracking-wider transition-colors select-none">Dismiss</span>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            {/* Catalog Browser */}
            <CatalogBrowser 
                isOpen={isCatalogOpen}
                onClose={() => setIsCatalogOpen(false)}
                cache={catalog}
                onAddItem={handleAddItemFromCatalog}
                isOnline={isOnline}
                storeName={summary.store.name}
                isLoading={isDownloading}
                onLoadCatalog={() => handleManualDownload()}
            />

        </main>

        {/* Sticky Controls */}
        {isSetup && (
            <>
                {/* Input Area */}
                <div className={`fixed left-0 right-0 p-4 transition-all duration-300 z-30 ${activeTab === 'list' ? 'bottom-16 lg:bottom-4' : 'hidden lg:block lg:bottom-4'}`}>
                    <div className="max-w-3xl mx-auto flex gap-2 md:gap-3">
                        {/* Catalog Button - Desktop */}
                        <button 
                           onClick={() => setIsCatalogOpen(true)}
                           className="hidden md:flex bg-white border border-slate-200 text-indigo-600 p-4 rounded-2xl shadow-lg hover:bg-indigo-50 transition-all hover:scale-105 active:scale-95"
                           title="Browse Store Catalog"
                        >
                            <LayoutGrid size={24} />
                        </button>

                        <form onSubmit={handleSubmit} className="flex-1 relative shadow-2xl rounded-2xl overflow-hidden">
                            <input 
                                type="text" 
                                className="w-full pl-5 md:pl-6 pr-12 md:pr-14 py-3.5 md:py-4 rounded-2xl border-0 focus:ring-4 focus:ring-indigo-500/30 text-slate-900 placeholder-slate-400 bg-white text-sm md:text-base"
                                placeholder={isOnline ? "Add 2 milk, remove bread..." : "Offline: Add items like 'milk'"}
                                value={userInput}
                                onChange={(e) => setUserInput(e.target.value)}
                                disabled={isLoading}
                            />
                            <button 
                                type="submit"
                                disabled={!userInput.trim() || isLoading}
                                className="absolute right-1.5 md:right-2 top-1.5 md:top-2 bottom-1.5 md:bottom-2 aspect-square bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl flex items-center justify-center transition-all"
                            >
                                <Send size={18} md:size={20} />
                            </button>
                        </form>
                    </div>
                </div>

                {/* Budget Footer - Desktop */}
                <div className="hidden md:block lg:hidden">
                    <BudgetOverview summary={summary} />
                </div>

                {/* Mobile Nav */}
                <MobileNav activeTab={isCatalogOpen ? 'catalog' : activeTab} onTabChange={(tab) => {
                    if (tab === 'catalog') {
                        setIsCatalogOpen(true);
                    } else {
                        setIsCatalogOpen(false);
                        setActiveTab(tab);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                }} />
            </>
        )}

        {/* Store Selector Modal */}
        <StoreSelector 
            isOpen={isStoreSelectorOpen}
            onClose={() => setIsStoreSelectorOpen(false)}
            onSelectStore={handleSelectStore}
            currentStoreName={summary.store.name}
            isOnline={isOnline}
            onCatalogUpdated={reloadCatalog}
        />

        {/* Technical Specification & AI Scraper Modal */}
        <DocsGuideModal 
            isOpen={isDocsOpen}
            onClose={() => setIsDocsOpen(false)}
        />
    </div>
  );
};

export default App;
