import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { Button } from './Button';

interface EmptyStateProps {
  filter?: string;
  onAddPress?: () => void;
  title?: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  filter,
  onAddPress,
  title,
  description,
  actionTitle,
  onAction
}) => {
  const { colors } = useTheme();

  let finalTitle = title;
  let finalDesc = description;
  let finalBtnText = actionTitle || '+ Add Loan';
  let finalAction = onAction || onAddPress;

  if (filter) {
    switch (filter) {
      case 'pending':
        finalTitle = 'No Pending Loans';
        finalDesc = 'You currently have no outstanding loans pending repayment.';
        break;
      case 'overdue':
        finalTitle = 'No Overdue Loans';
        finalDesc = 'Great job! None of your personal loans are past their due date.';
        break;
      case 'repaid':
        finalTitle = 'No Repaid Loans';
        finalDesc = 'Loans marked as repaid will be archived here for record keeping.';
        break;
      default:
        finalTitle = 'No Loans Recorded Yet';
        finalDesc = 'Start tracking money lent to friends, due dates, and repayment records.';
        break;
    }
  }

  const iconName =
    filter === 'overdue'
      ? 'checkmark-done-circle-outline'
      : filter === 'repaid'
      ? 'archive-outline'
      : 'wallet-outline';

  return (
    <View style={styles.container}>
      <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
        <Ionicons name={iconName} size={32} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{finalTitle}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>{finalDesc}</Text>
      {finalAction && (
        <Button
          title={finalBtnText}
          onPress={finalAction}
          style={styles.button}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center'
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20
  },
  button: {
    minWidth: 160
  }
});
