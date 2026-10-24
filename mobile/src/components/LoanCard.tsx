import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Loan } from '../types';
import { Badge } from './Badge';
import { formatDate } from '../utils/currency';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';

interface LoanCardProps {
  loan: Loan;
  onPress: (loan: Loan) => void;
}

export const LoanCard: React.FC<LoanCardProps> = ({ loan, onPress }) => {
  const { colors, isDark } = useTheme();
  const { formatAmount } = useCurrency();

  const isRepaid = loan.status === 'repaid';
  const isOverdue = loan.isOverdue && !isRepaid;
  const hasPartialRepayment = !isRepaid && (loan.paidAmount || 0) > 0;
  const paidPercent = loan.amount > 0 ? Math.min(100, Math.round(((loan.paidAmount || 0) / loan.amount) * 100)) : 0;

  // Avatar initials
  const initials = loan.friendName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <TouchableOpacity
      onPress={() => onPress(loan)}
      activeOpacity={0.75}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: isOverdue ? colors.overdue : colors.border
        },
        isRepaid && { opacity: 0.8 }
      ]}
    >
      <View style={styles.cardContent}>
        {/* Left: Avatar & Friend Info */}
        <View style={styles.leftSection}>
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: isOverdue
                  ? colors.overdueLight
                  : isRepaid
                  ? colors.repaidLight
                  : colors.surfaceElevated
              }
            ]}
          >
            {initials ? (
              <Text
                style={[
                  styles.avatarText,
                  {
                    color: isOverdue
                      ? colors.overdueDark
                      : isRepaid
                      ? colors.repaidDark
                      : colors.text
                  }
                ]}
              >
                {initials}
              </Text>
            ) : (
              <Ionicons
                name="person-outline"
                size={16}
                color={isOverdue ? colors.overdueDark : isRepaid ? colors.repaidDark : colors.textSecondary}
              />
            )}
          </View>

          <View style={styles.textContainer}>
            <View style={styles.nameRow}>
              <Text style={[styles.friendName, { color: colors.text }]} numberOfLines={1}>
                {loan.friendName}
              </Text>
              {Boolean(loan.receiptPath) && (
                <Ionicons name="attach-outline" size={13} color={colors.textSecondary} style={{ marginLeft: 4 }} />
              )}
            </View>
            <Text style={[styles.dateText, { color: colors.textSecondary }]}>
              {isRepaid
                ? `Repaid on ${formatDate(loan.repaidAt || loan.dueDate)}`
                : isOverdue
                ? `Due ${formatDate(loan.dueDate)} (Overdue)`
                : `Due ${formatDate(loan.dueDate)}`}
            </Text>
          </View>
        </View>

        {/* Right: Amount & Status Badge */}
        <View style={styles.rightSection}>
          <Text
            style={[
              styles.amountValue,
              { color: colors.text },
              isOverdue && { color: colors.overdue },
              loan.status === 'pending' && !isOverdue && { color: colors.pending },
              isRepaid && { color: colors.textSecondary, textDecorationLine: 'line-through' }
            ]}
          >
            {formatAmount(loan.amount, true)}
          </Text>

          <View style={styles.badgeWrapper}>
            <Badge status={loan.status} isOverdue={loan.isOverdue} />
          </View>
        </View>
      </View>

      {/* Mini Installment Progress Bar (if partial repayment exists) */}
      {hasPartialRepayment && (
        <View style={styles.partialProgressBox}>
          <View style={styles.partialProgressRow}>
            <Text style={[styles.partialProgressText, { color: colors.pending }]}>
              Paid: {paidPercent}% ({formatAmount(loan.paidAmount || 0)})
            </Text>
            <Text style={[styles.partialRemainingText, { color: colors.textSecondary }]}>
              {formatAmount(loan.remainingAmount || (loan.amount - (loan.paidAmount || 0)))} left
            </Text>
          </View>
          <View style={[styles.miniProgressBarTrack, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.miniProgressBarFill,
                { width: `${paidPercent}%`, backgroundColor: colors.primary }
              ]}
            />
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2
  },
  overdueCardLight: {
    backgroundColor: '#FFFDFD',
    borderWidth: 1.2
  },
  overdueCardDark: {
    backgroundColor: '#1E1215',
    borderWidth: 1.2
  },
  cardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  avatarText: {
    fontWeight: '800',
    fontSize: 14
  },
  textContainer: {
    flex: 1
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  friendName: {
    fontSize: 15,
    fontWeight: '700'
  },
  receiptIcon: {
    fontSize: 12
  },
  dateText: {
    fontSize: 11,
    marginTop: 2
  },
  rightSection: {
    alignItems: 'flex-end',
    justifyContent: 'center'
  },
  amountValue: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 3
  },
  badgeWrapper: {
    alignItems: 'flex-end'
  },
  partialProgressBox: {
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(150, 150, 150, 0.2)'
  },
  partialProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  partialProgressText: {
    fontSize: 10,
    fontWeight: '700'
  },
  partialRemainingText: {
    fontSize: 10,
    fontWeight: '600'
  },
  miniProgressBarTrack: {
    height: 3.5,
    borderRadius: 2,
    overflow: 'hidden'
  },
  miniProgressBarFill: {
    height: '100%',
    borderRadius: 2
  }
});
