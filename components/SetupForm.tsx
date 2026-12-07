import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  Cloud,
  Download,
  MapPin,
  Search,
  Store,
  Wallet,
} from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { generateStoreCatalog, searchStores } from '../services/geminiService';
import { platform } from '../services/platform';
import {
  getCachedStores,
  processCatalogImages,
  saveStoreCache,
} from '../services/storageService';
import { StoreSuggestion } from '../types';

interface Props {
  onSetup: (store: string, location: string, budget: number) => void;
  onOpenDocs?: () => void;
}

export const SetupForm: React.FC<Props> = ({ onSetup, onOpenDocs }) => {
  const [storeQuery, setStoreQuery] = useState('');
  const [budget, setBudget] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [suggestions, setSuggestions] = useState<StoreSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [location, setLocation] = useState<{ lat: number; lng: number } | undefined>(
    undefined
  );
  const [selectedStore, setSelectedStore] = useState<StoreSuggestion | null>(null);
  const [savedStores, setSavedStores] = useState<
    { name: string; location: string; lastSynced: string }[]
  >([]);
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());

  const debounceTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshSavedStores = async () => {
    const stores = await getCachedStores();
    setSavedStores(stores);
  };

  useEffect(() => {
    refreshSavedStores();
    platform.getCurrentLocation().then((coords) => {
      if (coords) setLocation(coords);
    });
    return () => {
      if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
    };
  }, []);

  const handleStoreInput = (val: string) => {
    setStoreQuery(val);
    if (debounceTimeout.current) clearTimeout(debounceTimeout.current);

    if (val.trim().length > 2) {
      setIsSearching(true);
      setFormError(null);
      debounceTimeout.current = setTimeout(async () => {
        try {
          const results = await searchStores(val.trim(), location);
          setSuggestions(results);
        } catch (err: any) {
          setSuggestions([]);
          setFormError(err?.message || 'Failed to search stores. Please try again.');
        } finally {
          setIsSearching(false);
        }
      }, 250);
    } else {
      setSuggestions([]);
      setIsSearching(false);
    }
  };

  const handleDownload = async (store: StoreSuggestion) => {
    const id = store.name + store.location;
    setFormError(null);
    setDownloadingIds((prev) => new Set(prev).add(id));

    try {
      let cache = await generateStoreCatalog(store.name, store.location);
      await saveStoreCache(cache);
      await refreshSavedStores();

      cache = await processCatalogImages(cache);
      await saveStoreCache(cache);
      await refreshSavedStores();
    } catch (err: any) {
      setFormError(
        err?.message || `Failed to download ${store.name}. Please check connection.`
      );
    } finally {
      setDownloadingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleSelectStore = (store: StoreSuggestion) => {
    setSelectedStore(store);
    if (store.name !== storeQuery && suggestions.length === 0) {
      setStoreQuery(store.name);
    }
  };

  const handleSubmit = () => {
    const finalBudget = parseFloat(budget);
    if (!finalBudget || finalBudget <= 0) {
      setFormError('Please enter a valid budget amount.');
      return;
    }

    if (selectedStore) {
      onSetup(selectedStore.name, selectedStore.location, finalBudget);
    } else if (storeQuery.trim()) {
      onSetup(
        storeQuery.trim(),
        location ? 'My Location' : 'Unknown',
        finalBudget
      );
    }
  };

  const isSaved = (s: StoreSuggestion) =>
    savedStores.some(
      (saved) => saved.name === s.name && saved.location === s.location
    );

  const canSubmit =
    Boolean(parseFloat(budget) > 0) &&
    Boolean(selectedStore || storeQuery.trim().length > 0);

  return (
    <View style={styles.card}>
      <View style={styles.hero}>
        <View style={styles.heroTitleRow}>
          <Cloud size={28} color={COLORS.primaryLight} />
          <Text style={styles.heroTitle}>Prepare Trip</Text>
        </View>
        <Text style={styles.heroSubtitle}>
          Search and download store data for offline use.
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>1. Find &amp; Download Stores</Text>
            {location && (
              <View style={styles.gpsBadge}>
                <MapPin size={12} color={COLORS.emeraldDark} />
                <Text style={styles.gpsText}>GPS Active</Text>
              </View>
            )}
          </View>

          {formError && (
            <View style={styles.errorBox}>
              <AlertCircle size={16} color={COLORS.rose} />
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          )}

          <View style={styles.inputWrapper}>
            <Search size={18} color={COLORS.textLight} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Search stores (e.g. 'Checkers')"
              placeholderTextColor={COLORS.textLight}
              value={storeQuery}
              onChangeText={handleStoreInput}
              returnKeyType="search"
            />
            {isSearching && (
              <ActivityIndicator
                size="small"
                color={COLORS.primary}
                style={styles.inputSpinner}
              />
            )}
          </View>

          {(suggestions.length > 0 || (savedStores.length > 0 && !storeQuery)) && (
            <ScrollView
              style={styles.resultsBox}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {suggestions.length > 0
                ? suggestions.map((s, idx) => {
                    const saved = isSaved(s);
                    const id = s.name + s.location;
                    const loading = downloadingIds.has(id);
                    const isSelected =
                      selectedStore?.name === s.name &&
                      selectedStore?.location === s.location;

                    return (
                      <Pressable
                        key={`${id}-${idx}`}
                        onPress={() => handleSelectStore(s)}
                        style={[
                          styles.resultRow,
                          isSelected && styles.resultRowSelected,
                        ]}
                      >
                        <View style={styles.resultInfo}>
                          <Text
                            style={[
                              styles.resultName,
                              isSelected && styles.resultNameSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {s.name}
                          </Text>
                          <Text style={styles.resultLocation} numberOfLines={1}>
                            {s.location}
                          </Text>
                        </View>

                        {saved ? (
                          <View style={styles.savedChip}>
                            <Check size={12} color={COLORS.emeraldDark} />
                            <Text style={styles.savedChipText}>Saved</Text>
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => handleDownload(s)}
                            disabled={loading}
                            style={({ pressed }) => [
                              styles.downloadBtn,
                              pressed && styles.pressed,
                            ]}
                          >
                            {loading ? (
                              <ActivityIndicator size="small" color={COLORS.primary} />
                            ) : (
                              <Download size={13} color={COLORS.primary} />
                            )}
                            <Text style={styles.downloadBtnText}>
                              {loading ? 'Saving' : 'Download'}
                            </Text>
                          </Pressable>
                        )}
                      </Pressable>
                    );
                  })
                : savedStores.map((s, idx) => {
                    const isSelected =
                      selectedStore?.name === s.name &&
                      selectedStore?.location === s.location;
                    return (
                      <Pressable
                        key={`saved-${idx}`}
                        onPress={() =>
                          handleSelectStore({ name: s.name, location: s.location })
                        }
                        style={[
                          styles.resultRow,
                          isSelected && styles.resultRowSelected,
                        ]}
                      >
                        <View style={styles.resultInfo}>
                          <Text
                            style={[
                              styles.resultName,
                              isSelected && styles.resultNameSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {s.name}
                          </Text>
                          <Text style={styles.resultLocation} numberOfLines={1}>
                            {s.location}
                          </Text>
                        </View>
                        <View style={styles.offlineReadyChip}>
                          <Text style={styles.offlineReadyText}>Offline Ready</Text>
                        </View>
                      </Pressable>
                    );
                  })}
            </ScrollView>
          )}
        </View>

        {selectedStore && (
          <View style={styles.selectedCard}>
            <View style={styles.selectedIconBox}>
              <Store size={22} color={COLORS.primary} />
            </View>
            <View style={styles.selectedTextCol}>
              <Text style={styles.selectedKicker}>Selected Store</Text>
              <Text style={styles.selectedName} numberOfLines={1}>
                {selectedStore.name}
              </Text>
              <Text style={styles.selectedLocation} numberOfLines={1}>
                {selectedStore.location}
              </Text>
            </View>
          </View>
        )}

        <View style={[styles.section, !selectedStore && !storeQuery.trim() && styles.dimmed]}>
          <Text style={styles.sectionLabel}>2. Set Budget (R)</Text>
          <View style={styles.inputWrapper}>
            <Wallet size={18} color={COLORS.textLight} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, styles.budgetInput]}
              placeholder="Total Budget (e.g. 500)"
              placeholderTextColor={COLORS.textLight}
              value={budget}
              onChangeText={setBudget}
              keyboardType="decimal-pad"
              editable={Boolean(selectedStore || storeQuery.trim())}
            />
          </View>
        </View>

        <Pressable
          onPress={handleSubmit}
          disabled={!canSubmit}
          style={({ pressed }) => [
            styles.submitBtn,
            !canSubmit && styles.submitBtnDisabled,
            pressed && canSubmit && styles.pressed,
          ]}
        >
          <Text
            style={[
              styles.submitBtnText,
              !canSubmit && styles.submitBtnTextDisabled,
            ]}
          >
            Start Shopping
          </Text>
          <ArrowRight
            size={18}
            color={canSubmit ? '#FFFFFF' : COLORS.textLight}
          />
        </Pressable>

        {onOpenDocs && (
          <Pressable onPress={onOpenDocs} style={styles.docsLink}>
            <BookOpen size={14} color={COLORS.primary} />
            <Text style={styles.docsLinkText}>
              Read Technical Spec &amp; Scraper Guide
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  hero: {
    backgroundColor: COLORS.primary,
    padding: 24,
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  heroSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.primaryLight,
  },
  body: {
    padding: 20,
    gap: 20,
  },
  section: {
    gap: 10,
  },
  dimmed: {
    opacity: 0.45,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    color: COLORS.textLight,
  },
  gpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emeraldBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  gpsText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.emeraldDark,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    padding: 12,
    borderRadius: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.roseDark,
  },
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: 14,
    zIndex: 1,
  },
  inputSpinner: {
    position: 'absolute',
    right: 14,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingLeft: 42,
    paddingRight: 40,
    paddingVertical: 14,
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  budgetInput: {
    fontSize: 17,
    fontWeight: '800',
  },
  resultsBox: {
    maxHeight: 220,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
  },
  resultRow: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  resultRowSelected: {
    backgroundColor: COLORS.primaryTint,
  },
  resultInfo: {
    flex: 1,
    minWidth: 0,
  },
  resultName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  resultNameSelected: {
    color: COLORS.primaryDark,
  },
  resultLocation: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  savedChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.emeraldDark,
    textTransform: 'uppercase',
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  downloadBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
    textTransform: 'uppercase',
  },
  offlineReadyChip: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  offlineReadyText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  selectedCard: {
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selectedIconBox: {
    backgroundColor: COLORS.surface,
    padding: 10,
    borderRadius: 12,
  },
  selectedTextCol: {
    flex: 1,
    minWidth: 0,
  },
  selectedKicker: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  selectedName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  selectedLocation: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  submitBtn: {
    minHeight: 52,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnDisabled: {
    backgroundColor: COLORS.surfaceMuted,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  submitBtnTextDisabled: {
    color: COLORS.textLight,
  },
  docsLink: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  docsLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  pressed: {
    opacity: 0.75,
  },
});
