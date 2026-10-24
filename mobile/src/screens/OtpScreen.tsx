import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Otp'>;

export const OtpScreen: React.FC<Props> = ({ route, navigation }) => {
  const { phoneNumber, devMockOtp } = route.params;
  const { login } = useAuth();
  const { colors, isDark } = useTheme();

  const [otp, setOtp] = useState('');
  const [activeMockOtp, setActiveMockOtp] = useState<string | null>(devMockOtp || null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(30);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerifyOtp = async () => {
    setError(null);
    const cleanOtp = otp.trim();

    if (!cleanOtp || cleanOtp.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      await login(phoneNumber, cleanOtp);
      // Auth context updates and RootNavigator automatically navigates to Dashboard
    } catch (err: any) {
      setError(err.message || 'OTP verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;

    setError(null);
    setResending(true);
    try {
      const res = await api.requestOtp(phoneNumber);
      setCooldown(30);
      setOtp('');
      if (res.data?.devMockOtp) {
        setActiveMockOtp(res.data.devMockOtp);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back Action */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Text style={[styles.backText, { color: colors.primary }]}>← Change Phone Number</Text>
          </TouchableOpacity>

          {/* Interactive Mock SMS Notification Banner */}
          {activeMockOtp ? (
            <View
              style={[
                styles.smsNotificationCard,
                {
                  backgroundColor: colors.cardSecondary,
                  borderColor: colors.border
                }
              ]}
            >
              <View style={styles.smsNotificationTop}>
                <View style={[styles.smsIconCircle, { backgroundColor: colors.primaryLight }]}>
                  <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.primary} />
                </View>
                <View style={styles.smsContent}>
                  <View style={styles.smsHeaderRow}>
                    <Text style={[styles.smsSender, { color: colors.textSecondary }]}>MESSAGES • MOCK SMS</Text>
                    <Text style={[styles.smsTimestamp, { color: colors.textMuted }]}>now</Text>
                  </View>
                  <Text style={[styles.smsBody, { color: colors.text }]}>
                    Your MiniLedger verification code is{' '}
                    <Text style={[styles.smsCodeBold, { color: colors.primary }]}>{activeMockOtp}</Text>.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={[
                  styles.autofillButton,
                  {
                    backgroundColor: colors.primary,
                    borderColor: colors.primary
                  }
                ]}
                onPress={() => {
                  setOtp(activeMockOtp);
                  if (error) setError(null);
                }}
                activeOpacity={0.8}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="flash" size={13} color={colors.activeTabText} />
                  <Text style={[styles.autofillButtonText, { color: colors.activeTabText }]}>
                    Autofill {activeMockOtp}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.iconCircle, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
              <Ionicons name="shield-checkmark-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>Enter Verification Code</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              We sent a 6-digit code for{' '}
              <Text style={[styles.phoneHighlight, { color: colors.text }]}>{phoneNumber}</Text>
            </Text>
          </View>

          {/* Form Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                shadowColor: colors.shadowColor
              }
            ]}
          >
            <Input
              label="6-Digit OTP"
              placeholder="••••••"
              keyboardType="number-pad"
              maxLength={6}
              value={otp}
              onChangeText={(text) => {
                setOtp(text);
                if (error) setError(null);
              }}
              style={styles.otpInput}
              error={error || undefined}
            />

            <Button
              title="Verify & Log In"
              onPress={handleVerifyOtp}
              loading={loading}
              disabled={loading || otp.trim().length !== 6}
              style={styles.verifyButton}
            />

            {/* Resend Action */}
            <View style={styles.resendContainer}>
              <Text style={[styles.resendPrompt, { color: colors.textSecondary }]}>Didn&apos;t receive the code? </Text>
              {cooldown > 0 ? (
                <Text style={[styles.cooldownText, { color: colors.textMuted }]}>Resend in {cooldown}s</Text>
              ) : (
                <TouchableOpacity
                  onPress={handleResendOtp}
                  disabled={resending}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.resendLink, { color: colors.primary }]}>
                    {resending ? 'Sending...' : 'Resend Code'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Assessment Terminal Helper */}
          <View
            style={[
              styles.terminalNotice,
              {
                backgroundColor: colors.cardSecondary,
                borderColor: colors.border
              }
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Ionicons name="terminal-outline" size={15} color={colors.primary} />
              <Text style={[styles.terminalNoticeTitle, { color: colors.text }]}>Backend Terminal Log</Text>
            </View>
            <Text style={[styles.terminalNoticeDesc, { color: colors.textSecondary }]}>
              Look in the terminal running &apos;npm run dev&apos; to view the generated OTP.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1
  },
  container: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center'
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: 20,
    paddingVertical: 6,
    paddingHorizontal: 4
  },
  backText: {
    fontSize: 14,
    fontWeight: '600'
  },
  header: {
    alignItems: 'center',
    marginBottom: 28
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20
  },
  phoneHighlight: {
    fontWeight: '700'
  },
  card: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3
  },
  otpInput: {
    textAlign: 'center',
    fontSize: 24,
    letterSpacing: 8,
    fontWeight: '700'
  },
  verifyButton: {
    marginTop: 8
  },
  resendContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18
  },
  resendPrompt: {
    fontSize: 13
  },
  cooldownText: {
    fontSize: 13,
    fontWeight: '600'
  },
  resendLink: {
    fontSize: 13,
    fontWeight: '700'
  },
  terminalNotice: {
    marginTop: 24,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1
  },
  terminalNoticeTitle: {
    fontSize: 12,
    fontWeight: '700'
  },
  terminalNoticeDesc: {
    fontSize: 12,
    lineHeight: 16
  },
  smsNotificationCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 20,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3
  },
  smsNotificationTop: {
    flexDirection: 'row',
    alignItems: 'flex-start'
  },
  smsIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  smsContent: {
    flex: 1
  },
  smsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2
  },
  smsSender: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8
  },
  smsTimestamp: {
    fontSize: 10
  },
  smsBody: {
    fontSize: 13,
    lineHeight: 18
  },
  smsCodeBold: {
    fontWeight: '800',
    letterSpacing: 1
  },
  autofillButton: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  autofillButtonText: {
    fontSize: 12,
    fontWeight: '700'
  }
});
