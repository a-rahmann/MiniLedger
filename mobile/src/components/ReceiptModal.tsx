import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

interface ReceiptModalProps {
  visible: boolean;
  receiptUrl: string | null;
  friendName: string;
  onClose: () => void;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  visible,
  receiptUrl,
  friendName,
  onClose
}) => {
  const { colors, isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (visible) {
      setLoading(true);
      setHasError(false);
    }
  }, [visible, receiptUrl, retryCount]);

  if (!receiptUrl) return null;

  const handleRetry = () => {
    setLoading(true);
    setHasError(false);
    setRetryCount((prev) => prev + 1);
  };

  // Append a cache-buster query if retrying
  const effectiveUrl = retryCount > 0 
    ? `${receiptUrl}${receiptUrl.includes('?') ? '&' : '?'}retry=${retryCount}`
    : receiptUrl;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView
        style={[
          styles.overlay,
          {
            backgroundColor: isDark ? 'rgba(16, 23, 19, 0.96)' : 'rgba(23, 34, 28, 0.92)'
          }
        ]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        {/* Top Header */}
        <View style={[styles.header, { borderBottomColor: 'rgba(255, 255, 255, 0.12)' }]}>
          <View style={styles.titleContainer}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="attach-outline" size={13} color={colors.primary} />
              <Text style={[styles.badgeText, { color: colors.primary }]}>RECEIPT</Text>
            </View>
            <Text style={styles.title} numberOfLines={1}>
              {friendName}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton} activeOpacity={0.8}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>

        {/* Content Area */}
        <View style={styles.imageContainer}>
          {loading && !hasError && (
            <View style={styles.centeredContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.statusText, { color: '#A5B0A7' }]}>Loading receipt...</Text>
            </View>
          )}

          {hasError && (
            <View style={styles.centeredContainer}>
              <View style={[styles.errorIconCircle, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                <Ionicons name="alert-circle-outline" size={32} color={colors.overdue} />
              </View>
              <Text style={styles.errorTitle}>Receipt Unavailable</Text>
              <Text style={[styles.errorSubtitle, { color: '#A5B0A7' }]}>
                The receipt image could not be loaded. Please ensure the backend server is reachable.
              </Text>
              <TouchableOpacity
                style={[styles.retryButton, { backgroundColor: colors.primary }]}
                onPress={handleRetry}
                activeOpacity={0.8}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="refresh-outline" size={14} color={colors.activeTabText} />
                  <Text style={[styles.retryButtonText, { color: colors.activeTabText }]}>Tap to Retry</Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          <Image
            key={`${effectiveUrl}-${retryCount}`}
            source={{ uri: effectiveUrl }}
            style={[styles.image, (loading || hasError) && styles.hiddenImage]}
            resizeMode="contain"
            onLoadStart={() => {
              setLoading(true);
              setHasError(false);
            }}
            onLoad={() => {
              setLoading(false);
              setHasError(false);
            }}
            onError={(e) => {
              console.warn('[ReceiptModal] Image load error:', e.nativeEvent?.error || 'Failed to load');
              setLoading(false);
              setHasError(true);
            }}
          />
        </View>

        {/* Bottom Hint */}
        <View style={[styles.footer, { borderTopColor: 'rgba(255, 255, 255, 0.08)' }]}>
          <Text style={[styles.footerText, { color: '#A5B0A7' }]}>Attached proof of transaction for {friendName}</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'space-between'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1
  },
  titleContainer: {
    flex: 1,
    marginRight: 12
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 2
  },
  title: {
    color: '#F2F4EF',
    fontSize: 18,
    fontWeight: '700'
  },
  closeButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)'
  },
  closeText: {
    color: '#F2F4EF',
    fontWeight: '700',
    fontSize: 13
  },
  imageContainer: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative'
  },
  image: {
    width: SCREEN_WIDTH - 32,
    height: SCREEN_HEIGHT * 0.72,
    borderRadius: 12
  },
  hiddenImage: {
    opacity: 0,
    position: 'absolute'
  },
  centeredContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32
  },
  statusText: {
    fontSize: 14,
    marginTop: 12,
    fontWeight: '600'
  },
  errorIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16
  },
  errorTitle: {
    color: '#F2F4EF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center'
  },
  errorSubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10
  },
  retryButtonText: {
    fontWeight: '700',
    fontSize: 14
  },
  footer: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderTopWidth: 1
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500'
  }
});
