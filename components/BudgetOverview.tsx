import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, CheckCircle } from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { ShoppingListSummary, ThresholdState } from '../types';

interface Props {
  summary: ShoppingListSummary;
  isSidebar?: boolean;
}

const getStatusStyle = (status: ThresholdState) => {
  if (status === 'critical') {
    return {
      bg: COLORS.rose,
      bar: '#FB7185',
      label: 'Budget Exceeded!',
    };
  }
  if (status === 'warning') {
    return {
      bg: COLORS.amber,
      bar: '#FBBF24',
      label: 'Budget Warning (80%)',
    };
  }
  return {
    bg: COLORS.emerald,
    bar: '#34D399',
    label: 'On Track',
  };
};

export const BudgetOverview: React.FC<Props> = ({ summary }) => {
  const { subtotal, budget, remaining, thresholdState } = summary;
  if (budget <= 0) return null;

  const percentage = Math.min(100, Math.max(0, (subtotal / budget) * 100));
  const statusInfo = getStatusStyle(thresholdState);

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.kicker}>Total Spent</Text>
          <Text style={styles.spentAmount}>R{subtotal.toFixed(2)}</Text>
          <Text style={styles.budgetCaption}>of R{budget.toFixed(2)} budget</Text>
        </View>

        <View style={styles.rightCol}>
          <Text style={styles.kicker}>Remaining</Text>
          <Text
            style={[
              styles.remainingAmount,
              remaining < 0 && styles.remainingOver,
            ]}
          >
            R{remaining.toFixed(2)}
          </Text>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${percentage}%`,
              backgroundColor: statusInfo.bar,
            },
          ]}
        />
      </View>

      {thresholdState !== 'ok' ? (
        <View style={[styles.alertBanner, { backgroundColor: statusInfo.bg }]}>
          <AlertTriangle size={18} color="#FFFFFF" />
          <Text style={styles.alertText}>{statusInfo.label}</Text>
        </View>
      ) : (
        <View style={styles.healthyRow}>
          <CheckCircle size={15} color={COLORS.emeraldDark} />
          <Text style={styles.healthyText}>
            Within budget ({percentage.toFixed(0)}% used)
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 14,
  },
  rightCol: {
    alignItems: 'flex-end',
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: COLORS.textLight,
    marginBottom: 4,
  },
  spentAmount: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  budgetCaption: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textLight,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  remainingAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  remainingOver: {
    color: COLORS.rose,
  },
  progressTrack: {
    height: 12,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  alertBanner: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alertText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  healthyRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  healthyText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.emeraldDark,
  },
});
