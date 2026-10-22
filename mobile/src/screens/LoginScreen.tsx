import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors } from '../constants/colors';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { api } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async () => {
    setError(null);

    // Basic client validation
    const cleaned = phoneNumber.replace(/[\s\-()]/g, '');
    if (!cleaned) {
      setError('Please enter your 10-digit mobile number.');
      return;
    }

    if (cleaned.length < 10) {
      setError('Mobile number must be at least 10 digits.');
      return;
    }

    setLoading(true);
    try {
      const fullPhone = cleaned.startsWith('+91') ? cleaned : `+91${cleaned.replace(/^0+/, '')}`;
      const res = await api.requestOtp(fullPhone);

      navigation.navigate('Otp', {
        phoneNumber: res.data?.phoneNumber || fullPhone
      });
    } catch (err: any) {
      setError(err.message || 'Failed to request OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header Branding */}
          <View style={styles.brandContainer}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoEmoji}>📒</Text>
            </View>
            <Text style={styles.appName}>MiniLedger</Text>
            <Text style={styles.tagline}>Keep track of every rupee.</Text>
            <Text style={styles.subTagline}>
              Effortlessly track personal loans with friends, due dates, and repayments.
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sign In / Register</Text>
            <Text style={styles.cardSubtitle}>
              Enter your mobile number to receive a one-time verification code.
            </Text>

            <Input
              label="Mobile Number"
              prefix="+91 "
              placeholder="98765 43210"
              keyboardType="phone-pad"
              maxLength={12}
              value={phoneNumber}
              onChangeText={(text) => {
                setPhoneNumber(text);
                if (error) setError(null);
              }}
              error={error || undefined}
            />

            <Button
              title="Send OTP"
              onPress={handleSendOtp}
              loading={loading}
              disabled={loading}
              style={styles.submitButton}
            />

            {/* Assessment Note */}
            <View style={styles.noticeBox}>
              <Text style={styles.noticeTitle}>💡 Assessment Environment Note</Text>
              <Text style={styles.noticeText}>
                No real SMS is sent. Upon clicking &apos;Send OTP&apos;, the mock 6-digit OTP will be
                printed directly in the backend terminal logs.
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Secure & Private Personal Lending</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  container: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center'
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: 32
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.primary
  },
  logoEmoji: {
    fontSize: 32
  },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5
  },
  tagline: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
    marginTop: 4
  },
  subTagline: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
    lineHeight: 18
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4
  },
  cardSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 18,
    lineHeight: 18
  },
  submitButton: {
    marginTop: 8
  },
  noticeBox: {
    marginTop: 20,
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.cardSecondary,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary
  },
  noticeTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4
  },
  noticeText: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16
  },
  footer: {
    marginTop: 24,
    alignItems: 'center'
  },
  footerText: {
    fontSize: 12,
    color: colors.textMuted
  }
});
