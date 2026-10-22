import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors } from '../constants/colors';

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  message,
  onRetry,
  onDismiss
}) => {
  if (!message) return null;

  return (
    <View style={styles.banner}>
      <Text style={styles.icon}>⚠️</Text>
      <Text style={styles.message} numberOfLines={3}>
        {message}
      </Text>
      <View style={styles.actions}>
        {onRetry && (
          <TouchableOpacity onPress={onRetry} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        )}
        {onDismiss && (
          <TouchableOpacity onPress={onDismiss} style={styles.dismissButton}>
            <Text style={styles.dismissText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.overdueLight,
    borderWidth: 1,
    borderColor: colors.overdue,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16
  },
  icon: {
    fontSize: 16,
    marginRight: 8
  },
  message: {
    flex: 1,
    color: colors.overdueDark,
    fontSize: 13,
    fontWeight: '500'
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8
  },
  retryButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.overdue,
    marginRight: 6
  },
  retryText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.overdueDark
  },
  dismissButton: {
    padding: 4
  },
  dismissText: {
    fontSize: 14,
    color: colors.overdueDark,
    fontWeight: '700'
  }
});
