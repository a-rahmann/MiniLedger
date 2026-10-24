import React, { useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useWalkthrough } from '../context/WalkthroughContext';

export const WalkthroughWelcomeModal: React.FC = () => {
  const { showWelcomeModal, startWalkthrough, skipWalkthrough } = useWalkthrough();
  const { colors, isDark } = useTheme();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    if (showWelcomeModal) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 320,
          useNativeDriver: true
        })
      ]).start();
    } else {
      fadeAnim.setValue(0);
      slideAnim.setValue(24);
    }
  }, [showWelcomeModal, fadeAnim, slideAnim]);

  if (!showWelcomeModal) return null;

  return (
    <Modal visible={showWelcomeModal} transparent animationType="none">
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          {/* Header with Mascot/Logo */}
          <View style={styles.header}>
            <View
              style={[
                styles.logoWrap,
                { backgroundColor: isDark ? 'rgba(32, 180, 134, 0.16)' : 'rgba(8, 127, 91, 0.12)' }
              ]}
            >
              <Image
                source={require('../../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>Welcome to MiniLedger!</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Keep track of personal loans, repayment dates, and split expenses with confidence.
            </Text>
          </View>

          {/* Quick Features List */}
          <View style={[styles.featuresContainer, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
            <View style={styles.featureRow}>
              <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="wallet-outline" size={16} color={colors.primary} />
              </View>
              <View style={styles.featureTextWrap}>
                <Text style={[styles.featureTitle, { color: colors.text }]}>Live Financial Ledger</Text>
                <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>
                  Track total lent, recovered, and overdue loans in real time.
                </Text>
              </View>
            </View>

            <View style={styles.featureRow}>
              <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="calculator-outline" size={16} color={colors.primary} />
              </View>
              <View style={styles.featureTextWrap}>
                <Text style={[styles.featureTitle, { color: colors.text }]}>Smart Split Calculator</Text>
                <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>
                  Divide bills and create loans with calculated amounts directly.
                </Text>
              </View>
            </View>

            <View style={styles.featureRow}>
              <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="checkmark-done-circle-outline" size={16} color={colors.primary} />
              </View>
              <View style={styles.featureTextWrap}>
                <Text style={[styles.featureTitle, { color: colors.text }]}>Partial Repayment Milestones</Text>
                <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>
                  Record installments with atomic balance updates and receipts.
                </Text>
              </View>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              onPress={startWalkthrough}
              activeOpacity={0.85}
            >
              <Ionicons name="compass-outline" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.primaryButtonText}>Start Guided Tour (1 min)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryButton, { borderColor: colors.border }]}
              onPress={skipWalkthrough}
              activeOpacity={0.7}
            >
              <Text style={[styles.secondaryButtonText, { color: colors.textSecondary }]}>
                Skip for Now
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 12
  },
  header: {
    alignItems: 'center',
    marginBottom: 18
  },
  logoWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 10
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20
  },
  featuresContainer: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    marginBottom: 20,
    gap: 12
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  featureTextWrap: {
    flex: 1
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '700'
  },
  featureDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16
  },
  buttonGroup: {
    gap: 10
  },
  primaryButton: {
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center'
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700'
  },
  secondaryButton: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600'
  }
});
