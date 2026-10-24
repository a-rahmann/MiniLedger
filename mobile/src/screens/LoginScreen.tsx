import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { api } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, isDark } = useTheme();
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
        phoneNumber: res.data?.phoneNumber || fullPhone,
        devMockOtp: res.data?.devMockOtp
      });
    } catch (err: any) {
      setError(err.message || 'Failed to request OTP. Please try again.');
    } finally {
      setLoading(false);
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
          {/* Header Branding */}
          <View style={styles.brandContainer}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.logoImage}
              resizeMode="cover"
            />
            <Text style={[styles.appName, { color: colors.text }]}>MiniLedger</Text>
            <Text style={[styles.tagline, { color: colors.primary }]}>Keep track of every rupee.</Text>
            <Text style={[styles.subTagline, { color: colors.textSecondary }]}>
              Effortlessly track personal loans with friends, due dates, and repayments.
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
            <Text style={[styles.cardTitle, { color: colors.text }]}>Sign In / Register</Text>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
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
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: colors.cardSecondary,
                  borderLeftColor: colors.primary
                }
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Ionicons name="information-circle-outline" size={15} color={colors.primary} />
                <Text style={[styles.noticeTitle, { color: colors.text }]}>Assessment Environment Note</Text>
              </View>
              <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                No real SMS is sent. Upon clicking &apos;Send OTP&apos;, the mock 6-digit OTP will be
                printed directly in the backend terminal logs.
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textMuted }]}>
              Secure & Private Personal Lending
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
  brandContainer: {
    alignItems: 'center',
    marginBottom: 32
  },
  logoImage: {
    width: 76,
    height: 76,
    borderRadius: 22,
    marginBottom: 14,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4
  },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5
  },
  tagline: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 4
  },
  subTagline: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
    lineHeight: 18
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
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4
  },
  cardSubtitle: {
    fontSize: 13,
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
    borderLeftWidth: 3
  },
  noticeTitle: {
    fontSize: 12,
    fontWeight: '700'
  },
  noticeText: {
    fontSize: 11,
    lineHeight: 16
  },
  footer: {
    marginTop: 24,
    alignItems: 'center'
  },
  footerText: {
    fontSize: 12
  }
});
