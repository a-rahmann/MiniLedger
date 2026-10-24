import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';

interface SummaryCardProps {
  title: string;
  amount: number;
  type?: 'primary' | 'overdue' | 'repaid' | 'pending' | 'neutral';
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
  const { colors, isDark } = useTheme();
  const { formatAmount } = useCurrency();

  const getAmountColor = () => {
    switch (type) {
      case 'primary':
        // Emerald strictly for primary positive total lent
        return colors.primary;
      case 'overdue':
        // Accessible Red strictly for overdue balances
        return colors.overdue;
      case 'pending':
        // Muted Amber for pending / outstanding balances
        return colors.pending;
      case 'repaid':
        // Green for fully repaid
        return colors.repaid;
      default:
        return colors.text;
    }
  };

  const getBorderColor = () => {
    switch (type) {
      case 'overdue':
        return isDark ? 'rgba(239, 68, 68, 0.3)' : colors.overdueLight;
      default:
        return colors.border;
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: getBorderColor() }]}>
      <Text style={[styles.title, { color: colors.textSecondary }]}>{title}</Text>
      <Text style={[styles.amount, { color: getAmountColor() }]}>
        {formatAmount(amount)}
      </Text>
      {count !== undefined && (
        <Text style={[styles.countText, { color: colors.textMuted }]}>
          {count} {countLabel || 'entries'}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
    flex: 1
  },
  title: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4
  },
  amount: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 2
  },
  countText: {
    fontSize: 11,
    fontWeight: '500'
  }
});
