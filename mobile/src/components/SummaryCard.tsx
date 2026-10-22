import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../constants/colors';
import { formatINR } from '../utils/currency';

interface SummaryCardProps {
  title: string;
  amount: number;
  type?: 'primary' | 'overdue' | 'repaid' | 'neutral';
  count?: number;
  countLabel?: string;
}

export const SummaryCard: React.FC<SummaryCardProps> = ({
  title,
  amount,
  type = 'neutral',
  count,
  countLabel
}) => {
  const getAmountColor = () => {
    switch (type) {
      case 'primary':
        return colors.primary;
      case 'overdue':
        return colors.overdue;
      case 'repaid':
        return colors.repaid;
      default:
        return colors.text;
    }
  };

  const getBorderColor = () => {
    switch (type) {
      case 'overdue':
        return colors.overdueLight;
      default:
        return colors.border;
    }
  };

  return (
    <View style={[styles.card, { borderColor: getBorderColor() }]}>
      <Text style={styles.title}>{title}</Text>
      <Text style={[styles.amount, { color: getAmountColor() }]}>
        {formatINR(amount)}
      </Text>
      {count !== undefined && (
        <Text style={styles.countText}>
          {count} {countLabel || 'entries'}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    flex: 1
  },
  title: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6
  },
  amount: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4
  },
  countText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500'
  }
});
