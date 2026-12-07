import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Carrot,
  Check,
  Coffee,
  CreditCard,
  Download,
  Heart,
  Package,
  Percent,
  Plus,
  Search,
  Snowflake,
  Sparkles,
  Store,
  Tag,
  X,
} from 'lucide-react-native';
import { COLORS, getColorForBrand } from '../constants/theme';
import { ProductCatalogItem, StoreCache } from '../types';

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
  { id: 'Fresh & Perishables', icon: Carrot, label: 'Fresh & Perishables', bg: '#ECFDF5', color: '#059669' },
  { id: 'Pantry & Dry Goods', icon: Package, label: 'Pantry & Dry', bg: '#FFF7ED', color: '#EA580C' },
  { id: 'Frozen & Bakery', icon: Snowflake, label: 'Frozen & Bakery', bg: '#EFF6FF', color: '#2563EB' },
  { id: 'Household & Cleaning', icon: Sparkles, label: 'Household', bg: '#FAF5FF', color: '#9333EA' },
  { id: 'Personal Care & Health', icon: Heart, label: 'Personal Care', bg: '#FDF2F8', color: '#DB2777' },
  { id: 'Specialty & Miscellaneous', icon: Coffee, label: 'Specialty', bg: '#F0FDFA', color: '#0D9488' },
];

const ProductBrandBadge: React.FC<{ item: ProductCatalogItem }> = ({ item }) => {
  const [failed, setFailed] = useState(false);
  const src = item.logoBase64 || item.logoUrl;
  const fallbackBg = getColorForBrand(item.brand || item.name);
  const initial = (item.brand || item.name || '?')[0].toUpperCase();

  return (
    <View style={[styles.brandBox, { backgroundColor: fallbackBg }]}>
      <Text style={styles.brandInitial}>{initial}</Text>
      {src && !failed && (
        <Image
          source={{ uri: src }}
          style={styles.brandImage}
          resizeMode="contain"
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
};

export const CatalogBrowser: React.FC<Props> = ({
  isOpen,
  onClose,
  cache,
  onAddItem,
  isOnline,
  storeName,
  isLoading,
  onLoadCatalog,
}) => {
  const insets = useSafeAreaInsets();
  const [selectedCategory, setSelectedCategory] = useState<string>(CATEGORIES[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [addedItemIds, setAddedItemIds] = useState<Record<string, boolean>>({});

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
    setAddedItemIds((prev) => ({ ...prev, [item.id]: true }));
    setTimeout(() => {
      setAddedItemIds((prev) => ({ ...prev, [item.id]: false }));
    }, 1200);
  };

  const filteredItems = useMemo(() => {
    if (!cache) return [];
    let items = cache.products;

    if (debouncedSearchQuery) {
      const q = debouncedSearchQuery.toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.brand.toLowerCase().includes(q) ||
          (i.category && i.category.some((c) => c.toLowerCase().includes(q))) ||
          (i.tags && i.tags.some((t) => t.toLowerCase().includes(q)))
      );
    } else {
      items = items.filter((i) => i.category[0] === selectedCategory);
    }

    return items;
  }, [cache, selectedCategory, debouncedSearchQuery]);

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={[
          styles.container,
          { paddingTop: Math.max(insets.top, 12), paddingBottom: insets.bottom },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
            accessibilityLabel="Close catalog"
          >
            <X size={22} color={COLORS.textMuted} />
          </Pressable>

          <View style={styles.searchWrap}>
            <Search size={18} color={COLORS.textLight} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search catalog..."
              placeholderTextColor={COLORS.textLight}
              value={searchQuery}
              onChangeText={setSearchQuery}
              editable={Boolean(cache)}
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery('')}
                style={styles.clearSearchBtn}
              >
                <X size={16} color={COLORS.textLight} />
              </Pressable>
            )}
          </View>
        </View>

        {!searchQuery && cache && (
          <View style={styles.categoryBar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryScroll}
            >
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isActive = selectedCategory === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setSelectedCategory(cat.id)}
                    style={[
                      styles.categoryTab,
                      isActive && styles.categoryTabActive,
                    ]}
                  >
                    <View style={[styles.catIconBox, { backgroundColor: cat.bg }]}>
                      <Icon size={16} color={cat.color} />
                    </View>
                    <Text
                      style={[
                        styles.catLabel,
                        isActive && styles.catLabelActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {!cache ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCard}>
              <Store size={42} color={COLORS.textLight} />
            </View>
            <Text style={styles.emptyHeading}>Catalog Not Available</Text>
            <Text style={styles.emptySubtext}>
              {isOnline
                ? `Generate a product catalog for "${storeName}" to browse items online and offline.`
                : `No offline data found for "${storeName}". Connect to the internet to load items.`}
            </Text>

            {isOnline && (
              <Pressable
                onPress={onLoadCatalog}
                disabled={isLoading}
                style={({ pressed }) => [
                  styles.loadBtn,
                  pressed && styles.pressed,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Download size={18} color="#FFFFFF" />
                )}
                <Text style={styles.loadBtnText}>
                  {isLoading ? 'Generating...' : 'Load Catalog'}
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <FlatList
            data={filteredItems}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.gridContent}
            ListHeaderComponent={
              <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>
                  {searchQuery ? 'Search Results' : selectedCategory}
                </Text>
                <View style={styles.countChip}>
                  <Text style={styles.countChipText}>
                    {filteredItems.length} items
                  </Text>
                </View>
              </View>
            }
            ListEmptyComponent={
              <View style={styles.noItems}>
                <Package size={44} color={COLORS.textLight} />
                <Text style={styles.noItemsText}>No items found</Text>
              </View>
            }
            renderItem={({ item }) => {
              const isOnSpecial = Boolean(
                item.specialPrice !== undefined && item.specialPrice < item.price
              );
              const isAdded = Boolean(addedItemIds[item.id]);

              return (
                <View style={styles.productCard}>
                  {isOnSpecial && (
                    <View style={styles.specialCorner}>
                      {item.requiresLoyaltyCard && (
                        <CreditCard size={11} color="#FFFFFF" />
                      )}
                      <Text style={styles.specialCornerText}>SPECIAL</Text>
                    </View>
                  )}

                  <View style={styles.cardTopRow}>
                    <View style={styles.brandGroup}>
                      <ProductBrandBadge item={item} />
                      <Text style={styles.brandName} numberOfLines={1}>
                        {item.brand}
                      </Text>
                    </View>

                    {item.tags?.includes('house_brand') && !isOnSpecial && (
                      <View style={styles.houseBrandChip}>
                        <Text style={styles.houseBrandText}>House Brand</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.productName} numberOfLines={2}>
                    {item.name}
                  </Text>

                  {isOnSpecial && !!item.discountLabel && (
                    <View style={styles.discountRow}>
                      <Percent size={12} color={COLORS.rose} />
                      <Text style={styles.discountText}>{item.discountLabel}</Text>
                    </View>
                  )}

                  <View style={styles.subcatRow}>
                    <Tag size={11} color={COLORS.textLight} />
                    <Text style={styles.subcatText} numberOfLines={1}>
                      {item.category.slice(1).join(' › ') || item.category[0]}
                    </Text>
                  </View>

                  <View style={styles.cardFooter}>
                    <View>
                      {isOnSpecial ? (
                        <View style={styles.priceRow}>
                          <Text style={styles.specialPrice}>
                            R{item.specialPrice?.toFixed(2)}
                          </Text>
                          <Text style={styles.originalPrice}>
                            R{item.price.toFixed(2)}
                          </Text>
                        </View>
                      ) : (
                        <Text style={styles.regularPrice}>
                          R{item.price.toFixed(2)}
                        </Text>
                      )}
                      <Text style={styles.unitPrice}>
                        R{item.unitPrice?.toFixed(2)} /{' '}
                        {item.unit?.replace(/\d+/g, '') || 'unit'}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => handleAddClick(item)}
                      style={({ pressed }) => [
                        styles.addBtn,
                        isAdded && styles.addBtnSuccess,
                        pressed && styles.pressed,
                      ]}
                    >
                      {isAdded ? (
                        <>
                          <Check size={16} color="#FFFFFF" />
                          <Text style={styles.addBtnText}>Added!</Text>
                        </>
                      ) : (
                        <>
                          <Plus size={16} color="#FFFFFF" />
                          <Text style={styles.addBtnText}>Add</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: COLORS.background,
  },
  searchWrap: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: 14,
    zIndex: 1,
  },
  searchInput: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    paddingLeft: 42,
    paddingRight: 36,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  clearSearchBtn: {
    position: 'absolute',
    right: 10,
    padding: 6,
  },
  categoryBar: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  categoryScroll: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  categoryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  categoryTabActive: {
    backgroundColor: COLORS.primaryTint,
    borderBottomColor: COLORS.primary,
  },
  catIconBox: {
    padding: 6,
    borderRadius: 8,
  },
  catLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: COLORS.textMuted,
    letterSpacing: 0.5,
  },
  catLabelActive: {
    color: COLORS.primaryDark,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  emptyIconCard: {
    backgroundColor: COLORS.surface,
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 18,
  },
  emptyHeading: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  loadBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  gridContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  countChip: {
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
  },
  noItems: {
    alignItems: 'center',
    paddingVertical: 64,
    gap: 10,
  },
  noItemsText: {
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: COLORS.textLight,
  },
  productCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  specialCorner: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: COLORS.rose,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderBottomLeftRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    zIndex: 2,
  },
  specialCornerText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingRight: 52,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  brandBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandInitial: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  brandImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
  },
  brandName: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    flex: 1,
  },
  houseBrandChip: {
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  houseBrandText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.amberDark,
    textTransform: 'uppercase',
  },
  productName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  discountText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.rose,
    textTransform: 'uppercase',
  },
  subcatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 12,
  },
  subcatText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textLight,
    textTransform: 'uppercase',
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  regularPrice: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  specialPrice: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.rose,
    fontVariant: ['tabular-nums'],
  },
  originalPrice: {
    fontSize: 12,
    color: COLORS.textLight,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  unitPrice: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textLight,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  addBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: COLORS.textPrimary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addBtnSuccess: {
    backgroundColor: COLORS.emeraldDark,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  pressed: {
    opacity: 0.75,
  },
});
