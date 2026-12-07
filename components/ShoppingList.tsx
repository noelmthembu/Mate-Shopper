import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  CornerDownRight,
  CreditCard,
  Minus,
  Percent,
  Plus,
  Search,
  Tag,
  Trash2,
} from 'lucide-react-native';
import { COLORS, getColorForBrand } from '../constants/theme';
import { AlternativeItem, ShoppingListItem } from '../types';

interface Props {
  items: ShoppingListItem[];
  alternatives: AlternativeItem[];
  currency: string;
  onRemove: (id: string) => void;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onApplyAlternative: (alt: AlternativeItem) => void;
  onFindAlternatives: (id: string) => void;
}

const getPriorityColors = (level: string) => {
  switch (level) {
    case 'essential':
      return { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' };
    case 'high':
      return { bg: '#FFEDD5', text: '#9A3412', border: '#FED7AA' };
    case 'low':
      return { bg: '#F1F5F9', text: '#334155', border: '#E2E8F0' };
    default:
      return { bg: '#DBEAFE', text: '#1E40AF', border: '#BFDBFE' };
  }
};

const ItemLogo: React.FC<{ item: ShoppingListItem }> = ({ item }) => {
  const [failed, setFailed] = useState(false);
  const src = item.logoBase64 || item.logoUrl;
  const fallbackBg = getColorForBrand(item.brand || item.name);
  const initial = (item.brand || item.name || '?')[0].toUpperCase();

  return (
    <View style={[styles.avatar, { backgroundColor: fallbackBg }]}>
      <Text style={styles.avatarInitial}>{initial}</Text>
      {src && !failed && (
        <Image
          source={{ uri: src }}
          style={styles.avatarImage}
          resizeMode="contain"
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
};

export const ShoppingList: React.FC<Props> = ({
  items,
  alternatives,
  currency,
  onRemove,
  onUpdateQuantity,
  onApplyAlternative,
  onFindAlternatives,
}) => {
  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Tag size={44} color={COLORS.textLight} />
        <Text style={styles.emptyTitle}>Your list is empty</Text>
        <Text style={styles.emptySubtitle}>
          Type a request below or open Catalog to browse items.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.listWrapper}>
      {items.map((item) => {
        const itemAlts = alternatives.filter((a) => a.forItemId === item.itemId);
        const isOnSpecial =
          item.specialPrice !== undefined && item.specialPrice < item.price;
        const priorityColors = getPriorityColors(item.priority);
        const lastCategory = item.category?.[item.category.length - 1] || 'Item';

        return (
          <View key={item.itemId} style={styles.itemGroup}>
            <View
              style={[
                styles.card,
                isOnSpecial ? styles.cardSpecial : styles.cardDefault,
              ]}
            >
              <ItemLogo item={item} />

              <View style={styles.cardBody}>
                <View style={styles.topRow}>
                  <View style={styles.infoCol}>
                    <View style={styles.metaRow}>
                      <View
                        style={[
                          styles.priorityChip,
                          {
                            backgroundColor: priorityColors.bg,
                            borderColor: priorityColors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.priorityText,
                            { color: priorityColors.text },
                          ]}
                        >
                          {item.priority}
                        </Text>
                      </View>

                      <Text style={styles.categoryLabel} numberOfLines={1}>
                        {lastCategory}
                      </Text>

                      {isOnSpecial && (
                        <View style={styles.specialChip}>
                          {item.requiresLoyaltyCard ? (
                            <CreditCard size={10} color={COLORS.rose} />
                          ) : (
                            <Percent size={10} color={COLORS.rose} />
                          )}
                          <Text style={styles.specialText} numberOfLines={1}>
                            {item.discountLabel || 'Special'}
                          </Text>
                        </View>
                      )}
                    </View>

                    <Text style={styles.itemName} numberOfLines={2}>
                      {item.name}
                    </Text>
                  </View>

                  <View style={styles.priceCol}>
                    {isOnSpecial ? (
                      <>
                        <Text style={styles.specialPriceText}>
                          {currency}
                          {item.specialPrice?.toFixed(2)}
                        </Text>
                        <Text style={styles.strikePriceText}>
                          {currency}
                          {item.price.toFixed(2)}
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.regularPriceText}>
                        {currency}
                        {item.price.toFixed(2)}
                      </Text>
                    )}

                    {!!item.unitPrice && (
                      <Text style={styles.unitPriceText}>
                        {currency}
                        {item.unitPrice.toFixed(2)} / unit
                      </Text>
                    )}
                  </View>
                </View>

                <View style={styles.bottomRow}>
                  <View style={styles.qtyAndBrandRow}>
                    <View style={styles.stepper}>
                      <Pressable
                        onPress={() =>
                          onUpdateQuantity(item.itemId, item.quantity - 1)
                        }
                        disabled={item.quantity <= 1}
                        style={({ pressed }) => [
                          styles.stepperBtn,
                          styles.stepperBtnLeft,
                          item.quantity <= 1 && styles.stepperDisabled,
                          pressed && styles.pressedFade,
                        ]}
                        accessibilityLabel="Decrease quantity"
                      >
                        <Minus size={14} color={COLORS.textSecondary} />
                      </Pressable>

                      <Text style={styles.qtyText}>{item.quantity}</Text>

                      <Pressable
                        onPress={() =>
                          onUpdateQuantity(item.itemId, item.quantity + 1)
                        }
                        style={({ pressed }) => [
                          styles.stepperBtn,
                          styles.stepperBtnRight,
                          pressed && styles.pressedFade,
                        ]}
                        accessibilityLabel="Increase quantity"
                      >
                        <Plus size={14} color={COLORS.textSecondary} />
                      </Pressable>
                    </View>

                    <View style={styles.brandUnitWrap}>
                      {!!item.brand && (
                        <View style={styles.brandChip}>
                          <Text style={styles.brandChipText} numberOfLines={1}>
                            {item.brand}
                          </Text>
                        </View>
                      )}
                      {!!item.unit && (
                        <Text style={styles.unitText} numberOfLines={1}>
                          {item.unit}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.actionsRow}>
                    {itemAlts.length === 0 && (
                      <Pressable
                        onPress={() => onFindAlternatives(item.itemId)}
                        style={({ pressed }) => [
                          styles.cheaperBtn,
                          pressed && styles.pressedFade,
                        ]}
                      >
                        <Search size={14} color={COLORS.primary} />
                        <Text style={styles.cheaperBtnText}>Cheaper</Text>
                      </Pressable>
                    )}

                    <Pressable
                      onPress={() => onRemove(item.itemId)}
                      style={({ pressed }) => [
                        styles.removeBtn,
                        pressed && styles.pressedFade,
                      ]}
                      accessibilityLabel="Remove item"
                    >
                      <Trash2 size={18} color={COLORS.textLight} />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>

            {itemAlts.length > 0 && (
              <View style={styles.altTree}>
                {itemAlts.map((alt, idx) => (
                  <Pressable
                    key={`${alt.altItem.itemId}-${idx}`}
                    onPress={() => onApplyAlternative(alt)}
                    style={({ pressed }) => [
                      styles.altCard,
                      pressed && styles.pressedFade,
                    ]}
                  >
                    <View style={styles.altBranchIcon}>
                      <CornerDownRight size={14} color={COLORS.emeraldDark} />
                    </View>
                    <View style={styles.altBody}>
                      <View style={styles.altBadgeRow}>
                        <View style={styles.savingsPill}>
                          <Text style={styles.savingsPillText}>
                            Save {currency}
                            {alt.savings.toFixed(2)}
                          </Text>
                        </View>
                        <Text style={styles.savingsPercent}>
                          ({alt.savingsPercent}% off)
                        </Text>
                      </View>
                      <Text style={styles.altName} numberOfLines={2}>
                        {alt.altItem.name}
                      </Text>
                      {!!alt.altItem.brand && (
                        <Text style={styles.altBrand}>{alt.altItem.brand}</Text>
                      )}
                    </View>

                    <View style={styles.swapBtn}>
                      <Text style={styles.swapBtnText}>Swap</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 4,
    textAlign: 'center',
  },
  listWrapper: {
    gap: 14,
  },
  itemGroup: {
    gap: 8,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
  },
  cardDefault: {
    borderColor: COLORS.border,
  },
  cardSpecial: {
    borderColor: COLORS.roseBorder,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
  },
  avatarImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  priorityChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  categoryLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: COLORS.textLight,
    letterSpacing: 0.4,
    maxWidth: 120,
  },
  specialChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  specialText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.rose,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  priceCol: {
    alignItems: 'flex-end',
  },
  regularPriceText: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  specialPriceText: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.rose,
    fontVariant: ['tabular-nums'],
  },
  strikePriceText: {
    fontSize: 11,
    color: COLORS.textLight,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  unitPriceText: {
    fontSize: 10,
    color: COLORS.textLight,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  qtyAndBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    height: 38,
    overflow: 'hidden',
  },
  stepperBtn: {
    width: 36,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnLeft: {
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  stepperBtnRight: {
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
  },
  stepperDisabled: {
    opacity: 0.35,
  },
  qtyText: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  brandUnitWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  brandChip: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    maxWidth: 96,
  },
  brandChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
  },
  unitText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cheaperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
  },
  cheaperBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
  },
  removeBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  pressedFade: {
    opacity: 0.7,
  },
  altTree: {
    marginLeft: 20,
    paddingLeft: 14,
    borderLeftWidth: 2,
    borderLeftColor: COLORS.border,
    gap: 8,
  },
  altCard: {
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  altBranchIcon: {
    padding: 4,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  altBody: {
    flex: 1,
  },
  altBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  savingsPill: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  savingsPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.emeraldDark,
  },
  savingsPercent: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.emeraldDark,
  },
  altName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  altBrand: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  swapBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  swapBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.emeraldDark,
  },
});
