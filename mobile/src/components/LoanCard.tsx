import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors } from '../constants/colors';
import { Loan } from '../types';
import { Badge } from './Badge';
import { formatINR, formatDate } from '../utils/currency';
import { Button } from './Button';

interface LoanCardProps {
  loan: Loan;
  onMarkRepaid: (loan: Loan) => void;
  onViewReceipt?: (loan: Loan) => void;
  isRepaying?: boolean;
}

export const LoanCard: React.FC<LoanCardProps> = ({
  loan,
  onMarkRepaid,
  onViewReceipt,
  isRepaying = false
}) => {
  const isRepaid = loan.status === 'repaid';
  const isOverdue = loan.isOverdue && !isRepaid;

  // Avatar initials
  const initials = loan.friendName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <View
      style={[
        styles.card,
        isOverdue && styles.overdueCard,
        isRepaid && styles.repaidCard
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.friendInfo}>
          <View style={[styles.avatar, isOverdue && styles.avatarOverdue]}>
            <Text style={[styles.avatarText, isOverdue && styles.avatarTextOverdue]}>
              {initials || 'F'}
            </Text>
          </View>
          <View>
            <Text style={styles.friendName}>{loan.friendName}</Text>
            <Text style={styles.dateText}>
              {isRepaid
                ? `Repaid on ${formatDate(loan.repaidAt || loan.dueDate)}`
                : isOverdue
                ? `Due ${formatDate(loan.dueDate)} (Overdue)`
                : `Due ${formatDate(loan.dueDate)}`}
            </Text>
          </View>
        </View>

        <Badge status={loan.status} isOverdue={loan.isOverdue} />
      </View>

      <View style={styles.divider} />

      <View style={styles.bottomRow}>
        <View>
          <Text style={styles.amountLabel}>Amount</Text>
          <Text
            style={[
              styles.amountValue,
              isOverdue && styles.amountValueOverdue,
              isRepaid && styles.amountValueRepaid
            ]}
          >
            {formatINR(loan.amount, true)}
          </Text>
        </View>

        <View style={styles.actionContainer}>
          {loan.receiptPath && onViewReceipt && (
            <TouchableOpacity
              onPress={() => onViewReceipt(loan)}
              style={styles.receiptButton}
              activeOpacity={0.7}
            >
              <Text style={styles.receiptButtonText}>📎 Receipt</Text>
            </TouchableOpacity>
          )}

          {!isRepaid ? (
            <Button
              title="Mark Repaid"
              size="small"
              variant="outline"
              loading={isRepaying}
              onPress={() => onMarkRepaid(loan)}
              style={styles.repayButton}
              textStyle={styles.repayButtonText}
            />
          ) : (
            <View style={styles.completedBadge}>
              <Text style={styles.completedText}>✓ Settled</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2
  },
  overdueCard: {
    borderColor: colors.overdue,
    borderWidth: 1.5,
    backgroundColor: '#FFFDFD'
  },
  repaidCard: {
    opacity: 0.88,
    backgroundColor: '#FAFAFA'
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  friendInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  avatarOverdue: {
    backgroundColor: colors.overdueLight
  },
  avatarText: {
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 15
  },
  avatarTextOverdue: {
    color: colors.overdueDark
  },
  friendName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text
  },
  dateText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
    marginVertical: 12
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  amountLabel: {
    fontSize: 11,
    color: colors.textMuted,
    textTransform: 'uppercase',
    fontWeight: '600'
  },
  amountValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2
  },
  amountValueOverdue: {
    color: colors.overdue
  },
  amountValueRepaid: {
    color: colors.textSecondary,
    textDecorationLine: 'line-through'
  },
  actionContainer: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  receiptButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: colors.cardSecondary,
    marginRight: 8
  },
  receiptButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary
  },
  repayButton: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight
  },
  repayButtonText: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: '600'
  },
  completedBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: colors.repaidLight
  },
  completedText: {
    color: colors.repaidDark,
    fontWeight: '600',
    fontSize: 12
  }
});
