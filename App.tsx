import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  AlertCircle,
  BookOpen,
  Check,
  Download,
  LayoutGrid,
  PieChart,
  RefreshCw,
  Send,
  Sparkles,
  Store,
  X,
} from 'lucide-react-native';
import { BudgetOverview } from './components/BudgetOverview';
import { CatalogBrowser } from './components/CatalogBrowser';
import { DocsGuideModal } from './components/DocsGuideModal';
import { AppTab, MobileNav } from './components/MobileNav';
import { ReconciliationModal } from './components/ReconciliationModal';
import { SetupForm } from './components/SetupForm';
import { ShoppingList } from './components/ShoppingList';
import { SplashScreen } from './components/SplashScreen';
import { StoreSelector } from './components/StoreSelector';
import { ThinkingConsole } from './components/ThinkingConsole';
import { COLORS } from './constants/theme';
import {
  generateStoreCatalog,
  processUserRequest,
  reconcileListPrices,
} from './services/geminiService';
import { processOfflineRequest } from './services/offlineService';
import { platform } from './services/platform';
import {
  createInitialState,
  loadActiveStoreCache,
  loadCurrentList,
  loadStoreCache,
  processCatalogImages,
  saveCurrentList,
  saveStoreCache,
} from './services/storageService';
import {
  AlternativeItem,
  ProductCatalogItem,
  ReconciliationResult,
  ShoppingListItem,
  ShoppingListSummary,
  StoreCache,
} from './types';

const recalculateSummaryTotals = (
  base: ShoppingListSummary,
  items: ShoppingListItem[],
  alternatives = base.alternatives
): ShoppingListSummary => {
  const subtotal = items.reduce((sum, item) => {
    const effectivePrice =
      item.specialPrice !== undefined && item.specialPrice < item.price
        ? item.specialPrice
        : item.price;
    return sum + effectivePrice * (item.quantity || 1);
  }, 0);
  const ratio = base.budget > 0 ? subtotal / base.budget : 0;
  return {
    ...base,
    items,
    subtotal,
    remaining: base.budget - subtotal,
    thresholdState: ratio >= 0.95 ? 'critical' : ratio >= 0.8 ? 'warning' : 'ok',
    alternatives,
  };
};

const ShopMateContent: React.FC = () => {
  const [summary, setSummary] = useState<ShoppingListSummary>(createInitialState());
  const [isHydrated, setIsHydrated] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>('list');

  const [catalog, setCatalog] = useState<StoreCache | null>(null);
  const [isCurrentStoreCached, setIsCurrentStoreCached] = useState(false);

  const [isStoreSelectorOpen, setIsStoreSelectorOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isDocsOpen, setIsDocsOpen] = useState(false);

  const [reconciliationResult, setReconciliationResult] =
    useState<ReconciliationResult | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);

  const [toasts, setToasts] = useState<{ id: string; message: string }[]>([]);
  const summaryRef = useRef(summary);
  summaryRef.current = summary;

  const showToast = useCallback((message: string) => {
    const id = Date.now().toString() + Math.random().toString().slice(2, 6);
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const handleReconciliationCheck = useCallback(async () => {
    if (isReconciling) return;
    const current = summaryRef.current;
    if (!current.store.name) return;

    try {
      setIsReconciling(true);
      const result = await reconcileListPrices(current);
      if (result.changes.length > 0) {
        setReconciliationResult(result);
      } else {
        setSummary(result.newSummary);
      }
    } catch (e) {
      console.error('Reconciliation failed', e);
    } finally {
      setIsReconciling(false);
    }
  }, [isReconciling]);

  useEffect(() => {
    let mounted = true;
    loadCurrentList().then((loaded) => {
      if (mounted && loaded) {
        setSummary(loaded);
      }
      if (mounted) setIsHydrated(true);
    });

    platform.getIsOnline().then((online) => {
      if (mounted) setIsOnline(online);
    });

    const unsubscribe = platform.subscribeNetworkStatus(async (online) => {
      setIsOnline(online);
      if (
        online &&
        summaryRef.current.items.some(
          (i) => i.priceSource === 'local_cache' || i.priceSource === 'user_input'
        )
      ) {
        await handleReconciliationCheck();
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [handleReconciliationCheck]);

  useEffect(() => {
    if (isHydrated && summary.store.name) {
      saveCurrentList(summary);
    }
  }, [summary, isHydrated]);

  const performCatalogGeneration = useCallback(
    async (storeName: string, location: string, isAuto = false) => {
      if (!isOnline) return;
      setIsDownloading(true);
      setDownloadStatus(
        isAuto ? 'Auto-generating store catalog...' : 'Generating store catalog...'
      );

      try {
        setDownloadStatus('Fetching items...');
        const result = await generateStoreCatalog(storeName, location);

        let nextCache: StoreCache = {
          storeName,
          location,
          lastSynced: new Date().toISOString(),
          products: result.products || [],
        };

        setCatalog(nextCache);
        setIsCurrentStoreCached(true);
        await saveStoreCache(nextCache);

        setDownloadStatus('Caching brand images...');
        nextCache = await processCatalogImages(nextCache);
        await saveStoreCache(nextCache);
        setCatalog(nextCache);
        setError(null);
      } catch (e: any) {
        console.warn('Catalog download warning:', e?.message || e);
        setError(
          e?.message || 'Failed to download store data. Please try again.'
        );
      } finally {
        setIsDownloading(false);
        setDownloadStatus('');
      }
    },
    [isOnline]
  );

  useEffect(() => {
    if (!summary.store.name) return;
    let active = true;

    loadStoreCache(summary.store.name, summary.store.location).then((cache) => {
      if (!active) return;
      setCatalog(cache);
      setIsCurrentStoreCached(Boolean(cache));

      if (!cache && isOnline && !isDownloading && !isLoading) {
        performCatalogGeneration(
          summary.store.name,
          summary.store.location,
          true
        );
      }
    });

    return () => {
      active = false;
    };
  }, [summary.store.name, summary.store.location, isOnline]);

  const reloadCatalog = async () => {
    if (summary.store.name) {
      const cache = await loadStoreCache(
        summary.store.name,
        summary.store.location
      );
      setCatalog(cache);
      setIsCurrentStoreCached(Boolean(cache));
    }
  };

  const handleConfirmReconciliation = () => {
    if (reconciliationResult) {
      setSummary(reconciliationResult.newSummary);
      setReconciliationResult(null);
    }
  };

  const handleSetup = async (
    store: string,
    location: string,
    budget: number
  ) => {
    setIsLoading(true);
    const initialPrompt = `I'm at ${store} in ${location}. My budget is ZAR${budget}. Reset the list to be empty but keep store and budget.`;
    try {
      const newSummary = await processUserRequest(summary, initialPrompt);
      setSummary(newSummary);
      setError(null);
    } catch (err: any) {
      setError(
        err?.message || 'Failed to initialize with AI. Please check your connection.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectStore = (name: string, location: string) => {
    setSummary((prev) => ({
      ...prev,
      store: { name, location },
    }));
  };

  const handleSubmitPrompt = async () => {
    if (!userInput.trim() || isLoading) return;
    const prompt = userInput.trim();
    setUserInput('');
    setIsLoading(true);
    setError(null);

    try {
      let newSummary: ShoppingListSummary;

      if (isOnline) {
        newSummary = await processUserRequest(summary, prompt);
      } else {
        const cache = await loadActiveStoreCache();
        if (!cache) {
          throw new Error(
            'No offline data available for this store. Connect to internet to download it.'
          );
        }
        if (cache.storeName !== summary.store.name) {
          throw new Error(
            `Offline data is for ${cache.storeName}, but you are at ${summary.store.name}.`
          );
        }
        newSummary = await processOfflineRequest(summary, prompt, cache);
      }

      if (newSummary.items.length > summary.items.length) {
        const addedCount = newSummary.items.length - summary.items.length;
        const lastAdded = newSummary.items[newSummary.items.length - 1];
        showToast(
          addedCount === 1
            ? `Added ${lastAdded.name} to list!`
            : `Added ${addedCount} items to list!`
        );
      } else if (newSummary.items.length < summary.items.length) {
        showToast('Item removed from list.');
      } else {
        showToast('List updated!');
      }

      setSummary(newSummary);
    } catch (err: any) {
      setError(err?.message || 'Failed to process request. Try again.');
      setUserInput(prompt);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddItemFromCatalog = (product: ProductCatalogItem) => {
    const newItem: ShoppingListItem = {
      itemId: product.id + Date.now(),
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
      priceConfidence: 'Medium',
      lastUpdated: new Date().toISOString(),
      logoUrl: product.logoUrl,
      logoBase64: product.logoBase64,
      specialPrice: product.specialPrice,
      discountLabel: product.discountLabel,
      requiresLoyaltyCard: product.requiresLoyaltyCard,
    };

    const nextItems = [...summary.items, newItem];
    setSummary(recalculateSummaryTotals(summary, nextItems));
    showToast(`Added ${product.brand ? `${product.brand} ` : ''}${product.name} to list!`);
  };

  const handleRemoveItem = (itemId: string) => {
    const nextItems = summary.items.filter((i) => i.itemId !== itemId);
    setSummary(recalculateSummaryTotals(summary, nextItems));
  };

  const handleUpdateQuantity = (itemId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    const nextItems = summary.items.map((i) =>
      i.itemId === itemId ? { ...i, quantity: newQuantity } : i
    );
    setSummary(recalculateSummaryTotals(summary, nextItems));
  };

  const handleApplyAlternative = (alt: AlternativeItem) => {
    const nextItems = summary.items.map((item) =>
      item.itemId === alt.forItemId ? alt.altItem : item
    );
    const remainingAlts = summary.alternatives.filter(
      (a) => a.forItemId !== alt.forItemId
    );
    setSummary(recalculateSummaryTotals(summary, nextItems, remainingAlts));
    showToast(`Swapped to ${alt.altItem.name}!`);
  };

  const handleFindAlternatives = async (itemId: string) => {
    const item = summary.items.find((i) => i.itemId === itemId);
    if (!item || isLoading) return;

    setIsLoading(true);
    setError(null);
    const prompt = `Find and suggest up to 3 cheaper alternatives for '${item.name}', prioritizing same-store options.`;

    try {
      if (isOnline) {
        const newSummary = await processUserRequest(summary, prompt);
        setSummary(newSummary);
      } else {
        const cache = await loadActiveStoreCache();
        if (cache && cache.storeName === summary.store.name) {
          const newSummary = await processOfflineRequest(summary, prompt, cache);
          setSummary(newSummary);
        } else {
          setError('Offline data missing or mismatch. Check your store settings.');
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to find alternatives. Try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const isSetup = summary.store.name !== '' && summary.budget > 0;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <StatusBar style="light" />

      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerInner}>
          <View style={styles.brandRow}>
            <View style={styles.brandIconBox}>
              <Sparkles size={18} color={COLORS.primary} />
            </View>
            <Text style={styles.brandTitle}>ShopMate</Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setIsDocsOpen(true)}
              style={({ pressed }) => [styles.docsBtn, pressed && styles.pressed]}
            >
              <BookOpen size={14} color={COLORS.primaryLight} />
              <Text style={styles.docsBtnText}>Docs</Text>
            </Pressable>

            <View style={styles.networkBadge}>
              <View
                style={[
                  styles.networkDot,
                  { backgroundColor: isOnline ? '#4ADE80' : '#F87171' },
                ]}
              />
              <Text style={styles.networkText}>
                {isOnline ? 'Online' : 'Offline'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Main Content Area */}
      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flexOne}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {!isSetup && !isLoading && (
            <SetupForm
              onSetup={handleSetup}
              onOpenDocs={() => setIsDocsOpen(true)}
            />
          )}

          {isSetup && isOnline && activeTab === 'list' && (
            <View style={styles.syncBanner}>
              <View style={styles.syncBannerLeft}>
                <View
                  style={[
                    styles.syncIconBox,
                    {
                      backgroundColor: isCurrentStoreCached
                        ? COLORS.emeraldBg
                        : COLORS.primaryTint,
                    },
                  ]}
                >
                  {isCurrentStoreCached ? (
                    <Check size={18} color={COLORS.emeraldDark} />
                  ) : (
                    <Download size={18} color={COLORS.primary} />
                  )}
                </View>
                <View style={styles.syncTextCol}>
                  <Text style={styles.syncTitle}>
                    {isCurrentStoreCached ? 'Offline Ready' : 'Store Catalog'}
                  </Text>
                  <Text style={styles.syncSub} numberOfLines={1}>
                    {isCurrentStoreCached
                      ? `${summary.store.name} synced & saved.`
                      : `Syncing with ${summary.store.name}...`}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() =>
                  performCatalogGeneration(
                    summary.store.name,
                    summary.store.location,
                    false
                  )
                }
                disabled={isDownloading}
                style={({ pressed }) => [
                  styles.syncBtn,
                  isCurrentStoreCached
                    ? styles.syncBtnUpdate
                    : styles.syncBtnPrimary,
                  pressed && styles.pressed,
                ]}
              >
                {isDownloading ? (
                  <ActivityIndicator
                    size="small"
                    color={isCurrentStoreCached ? COLORS.textMuted : '#FFFFFF'}
                  />
                ) : isCurrentStoreCached ? (
                  <RefreshCw size={13} color={COLORS.textMuted} />
                ) : (
                  <Download size={13} color="#FFFFFF" />
                )}
                <Text
                  style={[
                    styles.syncBtnText,
                    isCurrentStoreCached && { color: COLORS.textSecondary },
                  ]}
                >
                  {isDownloading
                    ? 'Syncing'
                    : isCurrentStoreCached
                    ? 'Update'
                    : 'Download'}
                </Text>
              </Pressable>
            </View>
          )}

          {error && (
            <View style={styles.errorBanner}>
              <AlertCircle size={18} color={COLORS.rose} />
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                onPress={() => setError(null)}
                accessibilityLabel="Dismiss error"
                style={{ padding: 4 }}
              >
                <X size={16} color={COLORS.roseDark} />
              </Pressable>
            </View>
          )}

          {isSetup && activeTab === 'list' && (
            <View>
              <ThinkingConsole
                thoughtSteps={summary.thoughtSteps}
                isOnline={isOnline}
              />
              <ShoppingList
                items={summary.items}
                alternatives={summary.alternatives}
                currency="R"
                onRemove={handleRemoveItem}
                onUpdateQuantity={handleUpdateQuantity}
                onApplyAlternative={handleApplyAlternative}
                onFindAlternatives={handleFindAlternatives}
              />
            </View>
          )}

          {isSetup && activeTab === 'budget' && (
            <View style={styles.panelCard}>
              <View style={styles.panelHeader}>
                <PieChart size={20} color={COLORS.primary} />
                <Text style={styles.panelTitle}>Budget Overview</Text>
              </View>
              <BudgetOverview summary={summary} isSidebar />
            </View>
          )}

          {isSetup && activeTab === 'store' && (
            <View style={styles.panelCard}>
              <View style={styles.panelHeader}>
                <Store size={20} color={COLORS.primary} />
                <Text style={styles.panelTitle}>Store Info</Text>
              </View>

              <View style={styles.storeSummaryBox}>
                <Text style={styles.storeSummaryKicker}>Current Store</Text>
                <Text style={styles.storeSummaryName}>{summary.store.name}</Text>
                <Text style={styles.storeSummaryLoc}>
                  {summary.store.location}
                </Text>
              </View>

              <Pressable
                onPress={() => setIsStoreSelectorOpen(true)}
                style={({ pressed }) => [
                  styles.switchStoreBtn,
                  pressed && styles.pressed,
                ]}
              >
                <RefreshCw size={16} color={COLORS.textSecondary} />
                <Text style={styles.switchStoreText}>Switch Store</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>

        {/* Bottom Prompt Bar on List Tab */}
        {isSetup && activeTab === 'list' && (
          <View style={styles.promptBar}>
            <Pressable
              onPress={() => setIsCatalogOpen(true)}
              style={({ pressed }) => [
                styles.catalogQuickBtn,
                pressed && styles.pressed,
              ]}
              accessibilityLabel="Browse catalog"
            >
              <LayoutGrid size={20} color={COLORS.primary} />
            </Pressable>

            <View style={styles.promptInputBox}>
              <TextInput
                style={styles.promptInput}
                placeholder={
                  isOnline
                    ? 'Add 2 milk, remove bread...'
                    : "Offline: Add items like 'milk'"
                }
                placeholderTextColor={COLORS.textLight}
                value={userInput}
                onChangeText={setUserInput}
                editable={!isLoading}
                onSubmitEditing={handleSubmitPrompt}
                returnKeyType="send"
              />
              <Pressable
                onPress={handleSubmitPrompt}
                disabled={!userInput.trim() || isLoading}
                style={({ pressed }) => [
                  styles.sendBtn,
                  (!userInput.trim() || isLoading) && styles.sendBtnDisabled,
                  pressed && styles.pressed,
                ]}
                accessibilityLabel="Send prompt"
              >
                <Send
                  size={17}
                  color={
                    !userInput.trim() || isLoading ? COLORS.textLight : '#FFFFFF'
                  }
                />
              </Pressable>
            </View>
          </View>
        )}

        {/* Bottom Tab Bar */}
        {isSetup && (
          <MobileNav
            activeTab={isCatalogOpen ? 'catalog' : activeTab}
            onTabChange={(tab) => {
              if (tab === 'catalog') {
                setIsCatalogOpen(true);
              } else {
                setIsCatalogOpen(false);
                setActiveTab(tab);
              }
            }}
          />
        )}
      </KeyboardAvoidingView>

      {/* Toasts */}
      {toasts.length > 0 && (
        <View style={styles.toastStack} pointerEvents="box-none">
          {toasts.map((toast) => (
            <Pressable
              key={toast.id}
              onPress={() =>
                setToasts((prev) => prev.filter((t) => t.id !== toast.id))
              }
              style={styles.toastCard}
            >
              <View style={styles.toastIconBox}>
                <Check size={14} color="#34D399" />
              </View>
              <Text style={styles.toastText} numberOfLines={2}>
                {toast.message}
              </Text>
              <Text style={styles.toastDismiss}>Dismiss</Text>
            </Pressable>
          ))}
        </View>
      )}

      {/* Blocking Overlays */}
      {(isLoading || isDownloading || (isReconciling && !reconciliationResult)) && (
        <View style={styles.overlayBackdrop}>
          <View style={styles.overlayCard}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.overlayTitle}>
              {isDownloading
                ? 'Syncing Store Catalog'
                : isReconciling
                ? 'Reconnecting'
                : isOnline
                ? 'ShopMate is thinking...'
                : 'Processing offline...'}
            </Text>
            {isDownloading && (
              <Text style={styles.overlaySub}>
                {downloadStatus || 'Please wait...'}
              </Text>
            )}
            {isReconciling && (
              <Text style={styles.overlaySub}>Checking latest prices...</Text>
            )}
          </View>
        </View>
      )}

      {/* Modals */}
      {reconciliationResult && (
        <ReconciliationModal
          result={reconciliationResult}
          currency="R"
          onConfirm={handleConfirmReconciliation}
          onCancel={() => setReconciliationResult(null)}
        />
      )}

      <CatalogBrowser
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        cache={catalog}
        onAddItem={handleAddItemFromCatalog}
        isOnline={isOnline}
        storeName={summary.store.name}
        isLoading={isDownloading}
        onLoadCatalog={() => {
          if (summary.store.name) {
            performCatalogGeneration(
              summary.store.name,
              summary.store.location,
              false
            );
          }
        }}
      />

      <StoreSelector
        isOpen={isStoreSelectorOpen}
        onClose={() => setIsStoreSelectorOpen(false)}
        onSelectStore={handleSelectStore}
        currentStoreName={summary.store.name}
        isOnline={isOnline}
        onCatalogUpdated={reloadCatalog}
      />

      <DocsGuideModal isOpen={isDocsOpen} onClose={() => setIsDocsOpen(false)} />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ShopMateContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flexOne: {
    flex: 1,
  },
  header: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIconBox: {
    backgroundColor: '#FFFFFF',
    padding: 6,
    borderRadius: 10,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  docsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    minHeight: 36,
  },
  docsBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#E0E7FF',
  },
  networkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(49, 46, 129, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  networkDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  networkText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  syncBanner: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  syncBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  syncIconBox: {
    padding: 9,
    borderRadius: 12,
  },
  syncTextCol: {
    flex: 1,
  },
  syncTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  syncSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    minHeight: 38,
  },
  syncBtnPrimary: {
    backgroundColor: COLORS.primary,
  },
  syncBtnUpdate: {
    backgroundColor: COLORS.surfaceMuted,
  },
  syncBtnText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: '#FFFFFF',
  },
  errorBanner: {
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.roseDark,
  },
  panelCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: 20,
    gap: 16,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  storeSummaryBox: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    padding: 14,
  },
  storeSummaryKicker: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: COLORS.textLight,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  storeSummaryName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  storeSummaryLoc: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  switchStoreBtn: {
    minHeight: 48,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  switchStoreText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  promptBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  catalogQuickBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingLeft: 14,
    paddingRight: 6,
    minHeight: 48,
  },
  promptInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 10,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: COLORS.surfaceMuted,
  },
  toastStack: {
    position: 'absolute',
    top: 72,
    left: 16,
    right: 16,
    gap: 8,
    zIndex: 100,
    alignItems: 'flex-end',
  },
  toastCard: {
    backgroundColor: COLORS.darkHeader,
    borderWidth: 1,
    borderColor: COLORS.darkBorder,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 360,
    width: '100%',
  },
  toastIconBox: {
    padding: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
  },
  toastText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  toastDismiss: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    color: COLORS.textMuted,
  },
  overlayBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 80,
    padding: 24,
  },
  overlayCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: 220,
  },
  overlayTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  overlaySub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
});
