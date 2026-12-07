import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertCircle,
  Check,
  Download,
  MapPin,
  RefreshCw,
  Search,
  Store,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { generateStoreCatalog, searchStores } from '../services/geminiService';
import {
  activateStoreCache,
  deleteStoreCache,
  getCachedStores,
  processCatalogImages,
  saveStoreCache,
} from '../services/storageService';
import { StoreSuggestion } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelectStore: (name: string, location: string) => void;
  currentStoreName: string;
  isOnline: boolean;
  onCatalogUpdated?: () => void;
}

export const StoreSelector: React.FC<Props> = ({
  isOpen,
  onClose,
  onSelectStore,
  currentStoreName,
  isOnline,
  onCatalogUpdated,
}) => {
  const [view, setView] = useState<'list' | 'add'>('list');
  const [cachedStores, setCachedStores] = useState<
    { name: string; location: string; lastSynced: string }[]
  >([]);

  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<StoreSuggestion[]>([]);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [deleteConfirmKey, setDeleteConfirmKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleteTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadStores = async () => {
    const stores = await getCachedStores();
    setCachedStores(stores);
  };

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
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [isOpen]);

  const handleSearch = (val: string) => {
    setQuery(val);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);

    if (val.trim().length > 2) {
      setIsSearching(true);
      setErrorMessage(null);
      searchTimeout.current = setTimeout(async () => {
        try {
          const results = await searchStores(val.trim());
          setSuggestions(results);
        } catch (err: any) {
          setSuggestions([]);
          setErrorMessage(err?.message || 'Failed to search stores. Please try again.');
        } finally {
          setIsSearching(false);
        }
      }, 250);
    } else {
      setSuggestions([]);
      setIsSearching(false);
    }
  };

  const handleDownloadStore = async (name: string, location: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const isUpdate = cachedStores.some(
      (s) => s.name === name && s.location === location
    );
    setIsDownloading(name + location);
    try {
      let cache = await generateStoreCatalog(name, location);
      await saveStoreCache(cache);
      await loadStores();
      if (onCatalogUpdated) onCatalogUpdated();

      cache = await processCatalogImages(cache);
      await saveStoreCache(cache);
      await loadStores();
      if (onCatalogUpdated) onCatalogUpdated();

      setSuccessMessage(
        `Successfully ${isUpdate ? 'updated' : 'downloaded'} offline catalog for ${name}!`
      );
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Failed to download store data. Please try again.'
      );
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDelete = async (name: string, location: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const key = name + location;
    if (deleteConfirmKey !== key) {
      setDeleteConfirmKey(key);
      if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
      deleteTimeoutRef.current = setTimeout(() => {
        setDeleteConfirmKey(null);
      }, 4000);
      return;
    }

    if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
    setDeleteConfirmKey(null);

    try {
      await deleteStoreCache(name, location);
      await loadStores();
      if (onCatalogUpdated) onCatalogUpdated();
      setSuccessMessage(`Removed offline catalog for ${name}.`);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch {
      setErrorMessage('Failed to delete store cache.');
    }
  };

  const handleSelect = async (name: string, location: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const success = await activateStoreCache(name, location);
    if (success) {
      onSelectStore(name, location);
      onClose();
    } else {
      setErrorMessage('Could not load store data.');
    }
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdropWrap}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={styles.sheet}>
          <View style={styles.handleBar} />

          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Store size={20} color={COLORS.primary} />
              <Text style={styles.headerTitle}>
                {view === 'list' ? 'My Stores' : 'Add New Store'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={COLORS.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            {errorMessage && (
              <View style={styles.errorAlert}>
                <AlertCircle size={16} color={COLORS.rose} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {successMessage && (
              <View style={styles.successAlert}>
                <Check size={16} color={COLORS.emeraldDark} />
                <Text style={styles.successText}>{successMessage}</Text>
              </View>
            )}

            {view === 'list' ? (
              <View style={styles.sectionStack}>
                {cachedStores.length === 0 ? (
                  <View style={styles.emptyState}>
                    <WifiOff size={44} color={COLORS.textLight} />
                    <Text style={styles.emptyTitle}>No offline stores saved</Text>
                    <Text style={styles.emptySub}>
                      Download store data to shop without internet.
                    </Text>
                  </View>
                ) : (
                  cachedStores.map((store) => {
                    const isActive = store.name === currentStoreName;
                    const key = store.name + store.location;
                    const isBusy = isDownloading === key;
                    const isConfirmingDelete = deleteConfirmKey === key;

                    return (
                      <Pressable
                        key={key}
                        onPress={() => handleSelect(store.name, store.location)}
                        style={[
                          styles.storeCard,
                          isActive && styles.storeCardActive,
                        ]}
                      >
                        <View style={styles.storeInfo}>
                          <View style={styles.storeTitleRow}>
                            <Text style={styles.storeName} numberOfLines={1}>
                              {store.name}
                            </Text>
                            {isActive && (
                              <View style={styles.activePill}>
                                <Text style={styles.activePillText}>Active</Text>
                              </View>
                            )}
                          </View>

                          <View style={styles.locationRow}>
                            <MapPin size={12} color={COLORS.textLight} />
                            <Text style={styles.storeLoc} numberOfLines={1}>
                              {store.location}
                            </Text>
                          </View>

                          <Text style={styles.syncedLabel}>
                            Synced:{' '}
                            {new Date(store.lastSynced).toLocaleDateString()}
                          </Text>
                        </View>

                        <View style={styles.storeActions}>
                          {isOnline && !isConfirmingDelete && (
                            <Pressable
                              onPress={() =>
                                handleDownloadStore(store.name, store.location)
                              }
                              disabled={isBusy}
                              style={styles.iconActionBtn}
                            >
                              {isBusy ? (
                                <ActivityIndicator size="small" color={COLORS.primary} />
                              ) : (
                                <RefreshCw size={18} color={COLORS.primary} />
                              )}
                            </Pressable>
                          )}

                          <Pressable
                            onPress={() =>
                              handleDelete(store.name, store.location)
                            }
                            style={[
                              styles.iconActionBtn,
                              isConfirmingDelete && styles.confirmDeleteBtn,
                            ]}
                          >
                            <Trash2
                              size={17}
                              color={
                                isConfirmingDelete ? '#FFFFFF' : COLORS.textLight
                              }
                            />
                            {isConfirmingDelete && (
                              <Text style={styles.confirmDeleteText}>Delete?</Text>
                            )}
                          </Pressable>
                        </View>
                      </Pressable>
                    );
                  })
                )}

                {isOnline ? (
                  <Pressable
                    onPress={() => setView('add')}
                    style={({ pressed }) => [
                      styles.addOfflineBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Download size={18} color={COLORS.textMuted} />
                    <Text style={styles.addOfflineText}>
                      Add Store for Offline
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.offlineNotice}>
                    <Text style={styles.offlineNoticeText}>
                      Connect to internet to add new stores.
                    </Text>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.sectionStack}>
                <View style={styles.searchWrap}>
                  <Search size={18} color={COLORS.textLight} style={styles.searchIcon} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search store name..."
                    placeholderTextColor={COLORS.textLight}
                    value={query}
                    onChangeText={handleSearch}
                  />
                  {isSearching && (
                    <ActivityIndicator
                      size="small"
                      color={COLORS.primary}
                      style={styles.searchSpinner}
                    />
                  )}
                </View>

                {suggestions.map((s, idx) => {
                  const isCached = cachedStores.some(
                    (cs) => cs.name === s.name && cs.location === s.location
                  );
                  const isBusy = isDownloading === s.name + s.location;

                  return (
                    <Pressable
                      key={`${s.name}-${idx}`}
                      onPress={() => handleDownloadStore(s.name, s.location)}
                      disabled={Boolean(isDownloading)}
                      style={[
                        styles.suggestionCard,
                        isCached && styles.suggestionCardCached,
                      ]}
                    >
                      <View style={styles.suggestionInfo}>
                        <Text style={styles.storeName} numberOfLines={1}>
                          {s.name}
                        </Text>
                        <Text style={styles.storeLoc} numberOfLines={1}>
                          {s.location}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.saveBadge,
                          isBusy
                            ? styles.saveBadgeBusy
                            : isCached
                            ? styles.saveBadgeCached
                            : styles.saveBadgeReady,
                        ]}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color={COLORS.textMuted} />
                        ) : isCached ? (
                          <Check size={14} color="#FFFFFF" />
                        ) : (
                          <Download size={14} color="#FFFFFF" />
                        )}
                        <Text
                          style={[
                            styles.saveBadgeText,
                            isBusy && { color: COLORS.textMuted },
                          ]}
                        >
                          {isBusy ? 'Saving' : isCached ? 'Saved' : 'Save'}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}

                {query.trim().length > 2 && !isSearching && suggestions.length === 0 && (
                  <Text style={styles.noResults}>No stores found.</Text>
                )}

                <Pressable
                  onPress={() => setView('list')}
                  style={styles.backBtn}
                >
                  <Text style={styles.backBtnText}>Back to My Stores</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdropWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  handleBar: {
    width: 40,
    height: 5,
    borderRadius: 999,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginTop: 10,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    backgroundColor: COLORS.primaryTint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.primaryDeep,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  closeBtn: {
    minWidth: 40,
    minHeight: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  body: {
    maxHeight: 520,
  },
  bodyContent: {
    padding: 20,
    paddingBottom: 32,
  },
  errorAlert: {
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.roseDark,
  },
  successAlert: {
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  successText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.emeraldDark,
  },
  sectionStack: {
    gap: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 36,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginTop: 8,
  },
  emptySub: {
    fontSize: 12,
    color: COLORS.textLight,
    textAlign: 'center',
  },
  storeCard: {
    borderWidth: 2,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  storeCardActive: {
    backgroundColor: COLORS.primaryTint,
    borderColor: COLORS.primaryBorder,
  },
  storeInfo: {
    flex: 1,
    minWidth: 0,
  },
  storeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storeName: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  activePill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  activePillText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  storeLoc: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '500',
    flexShrink: 1,
  },
  syncedLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textLight,
    textTransform: 'uppercase',
    marginTop: 8,
  },
  storeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconActionBtn: {
    minWidth: 40,
    minHeight: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  confirmDeleteBtn: {
    backgroundColor: COLORS.rose,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
  },
  confirmDeleteText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  addOfflineBtn: {
    minHeight: 50,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  addOfflineText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  offlineNotice: {
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  offlineNoticeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textLight,
    textTransform: 'uppercase',
  },
  searchWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: 14,
    zIndex: 1,
  },
  searchInput: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingLeft: 42,
    paddingRight: 40,
    paddingVertical: 13,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  searchSpinner: {
    position: 'absolute',
    right: 14,
  },
  suggestionCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  suggestionCardCached: {
    backgroundColor: COLORS.primaryTint,
    borderColor: COLORS.primaryBorder,
  },
  suggestionInfo: {
    flex: 1,
    minWidth: 0,
  },
  saveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveBadgeReady: {
    backgroundColor: COLORS.primary,
  },
  saveBadgeCached: {
    backgroundColor: COLORS.emeraldDark,
  },
  saveBadgeBusy: {
    backgroundColor: COLORS.surfaceMuted,
  },
  saveBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  noResults: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textLight,
  },
  backBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: COLORS.textLight,
  },
  pressed: {
    opacity: 0.75,
  },
});