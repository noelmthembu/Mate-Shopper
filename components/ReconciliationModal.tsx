import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  Check,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { ReconciliationResult } from '../types';

interface Props {
  result: ReconciliationResult;
  currency: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ReconciliationModal: React.FC<Props> = ({
  result,
  currency,
  onConfirm,
  onCancel,
}) => {
  const { changes, netBudgetImpact } = result;
  const isBudgetIncrease = netBudgetImpact > 0;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View style={styles.backdropWrap}>
        <Pressable style={styles.backdrop} onPress={onCancel} />

        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <RefreshCw size={24} color={COLORS.primaryLight} />
              <Text style={styles.title}>Price Sync</Text>
            </View>
            <Text style={styles.subtitle}>
              We found updated live prices for items you added offline.
            </Text>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            <View
              style={[
                styles.impactCard,
                isBudgetIncrease ? styles.impactIncrease : styles.impactDecrease,
              ]}
            >
              <View
                style={[
                  styles.impactIconBox,
                  {
                    backgroundColor: isBudgetIncrease ? '#FFE4E6' : '#D1FAE5',
                  },
                ]}
              >
                {isBudgetIncrease ? (
                  <TrendingUp size={22} color={COLORS.rose} />
                ) : (
                  <TrendingDown size={22} color={COLORS.emeraldDark} />
                )}
              </View>
              <View>
                <Text style={styles.impactKicker}>Net Budget Impact</Text>
                <Text
                  style={[
                    styles.impactAmount,
                    { color: isBudgetIncrease ? COLORS.roseDark : COLORS.emeraldDark },
                  ]}
                >
                  {isBudgetIncrease ? '+' : ''}
                  {currency}
                  {netBudgetImpact.toFixed(2)}
                </Text>
              </View>
            </View>

            <Text style={styles.changesHeading}>
              Price Changes ({changes.length})
            </Text>

            <View style={styles.changesList}>
              {changes.map((change) => {
                const isIncrease = change.diff > 0;
                return (
                  <View key={change.itemId} style={styles.changeRow}>
                    <Text style={styles.changeName} numberOfLines={1}>
                      {change.name}
                    </Text>

                    <View style={styles.changePrices}>
                      <Text style={styles.oldPrice}>
                        {currency}
                        {change.oldPrice.toFixed(2)}
                      </Text>
                      <ArrowRight size={13} color={COLORS.textLight} />
                      <Text
                        style={[
                          styles.newPrice,
                          {
                            color: isIncrease ? COLORS.rose : COLORS.emeraldDark,
                          },
                        ]}
                      >
                        {currency}
                        {change.newPrice.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
            >
              <X size={16} color={COLORS.textMuted} />
              <Text style={styles.cancelBtnText}>Keep Offline</Text>
            </Pressable>

            <Pressable
              onPress={onConfirm}
              style={({ pressed }) => [styles.confirmBtn, pressed && styles.pressed]}
            >
              <Check size={16} color="#FFFFFF" />
              <Text style={styles.confirmBtnText}>Update List</Text>
            </Pressable>
          </View>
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
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '86%',
    overflow: 'hidden',
  },
  header: {
    backgroundColor: COLORS.primary,
    padding: 24,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.primaryLight,
    marginTop: 6,
    fontWeight: '500',
  },
  body: {
    maxHeight: 380,
  },
  bodyContent: {
    padding: 20,
  },
  impactCard: {
    borderRadius: 16,
    borderWidth: 2,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 20,
  },
  impactIncrease: {
    backgroundColor: COLORS.roseBg,
    borderColor: COLORS.roseBorder,
  },
  impactDecrease: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  impactIconBox: {
    padding: 10,
    borderRadius: 12,
  },
  impactKicker: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  impactAmount: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  changesHeading: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  changesList: {
    gap: 8,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  changeName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  changePrices: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  oldPrice: {
    fontSize: 13,
    color: COLORS.textLight,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  newPrice: {
    fontSize: 14,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    backgroundColor: COLORS.background,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  cancelBtnText: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    color: COLORS.textMuted,
  },
  confirmBtn: {
    flex: 1,
    minHeight: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmBtnText: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.75,
  },
});
