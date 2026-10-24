import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { LoanStatus } from '../types';

interface BadgeProps {
  status: LoanStatus;
  isOverdue?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({ status, isOverdue = false }) => {
  const { colors } = useTheme();

  let bgColor = colors.pendingLight;
  let textColor = colors.pendingDark;
  let dotColor = colors.pending;
  let label = 'Pending';

  if (status === 'repaid') {
    bgColor = colors.repaidLight;
    textColor = colors.repaidDark;
    dotColor = colors.repaid;
    label = 'Repaid';
  } else if (isOverdue) {
    bgColor = colors.overdueLight;
    textColor = colors.overdueDark;
    dotColor = colors.overdue;
    label = 'Overdue';
  }

  return (
    <View style={[styles.badge, { backgroundColor: bgColor }]}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Text style={[styles.text, { color: textColor }]}>{label}</Text>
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
    fontWeight: '700'
  }
});
