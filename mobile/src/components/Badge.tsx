import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../constants/colors';
import { LoanStatus } from '../types';

interface BadgeProps {
  status: LoanStatus;
  isOverdue?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({ status, isOverdue = false }) => {
  let badgeStyle = styles.pending;
  let textStyle = styles.pendingText;
  let label = 'Pending';
  let dotColor = colors.pending;

  if (status === 'repaid') {
    badgeStyle = styles.repaid;
    textStyle = styles.repaidText;
    label = 'Repaid';
    dotColor = colors.repaid;
  } else if (isOverdue) {
    badgeStyle = styles.overdue;
    textStyle = styles.overdueText;
    label = 'Overdue';
    dotColor = colors.overdue;
  }

  return (
    <View style={[styles.badge, badgeStyle]}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Text style={[styles.text, textStyle]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6
  },
  text: {
    fontSize: 12,
    fontWeight: '600'
  },
  pending: {
    backgroundColor: colors.pendingLight
  },
  pendingText: {
    color: colors.pendingDark
  },
  overdue: {
    backgroundColor: colors.overdueLight
  },
  overdueText: {
    color: colors.overdueDark
  },
  repaid: {
    backgroundColor: colors.repaidLight
  },
  repaidText: {
    color: colors.repaidDark
  }
});
