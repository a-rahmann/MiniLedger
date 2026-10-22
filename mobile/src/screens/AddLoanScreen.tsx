import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '../constants/colors';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { api } from '../services/api';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddLoan'>;

export const AddLoanScreen: React.FC<Props> = ({ navigation }) => {
  const [friendName, setFriendName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [receiptImage, setReceiptImage] = useState<ImagePicker.ImagePickerAsset | null>(null);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Helper to set preset date
  const setPresetDate = (daysFromNow: number) => {
    const target = new Date();
    target.setDate(target.getDate() + daysFromNow);
    const yyyy = target.getFullYear();
    const mm = String(target.getMonth() + 1).padStart(2, '0');
    const dd = String(target.getDate()).padStart(2, '0');
    setDueDate(`${yyyy}-${mm}-${dd}`);
    if (errors.dueDate) {
      setErrors((prev) => ({ ...prev, dueDate: '' }));
    }
  };

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Camera roll permission is needed to attach receipt photos.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setReceiptImage(result.assets[0]);
      }
    } catch (err) {
      console.error('Image picker error:', err);
    }
  };

  const validate = (): boolean => {
    const newErrors: { [key: string]: string } = {};

    if (!friendName.trim()) {
      newErrors.friendName = "Friend's name is required.";
    }

    const numAmount = parseFloat(amount);
    if (!amount.trim()) {
      newErrors.amount = 'Loan amount is required.';
    } else if (isNaN(numAmount) || numAmount <= 0) {
      newErrors.amount = 'Amount must be greater than zero.';
    } else if (amount.includes('.') && amount.split('.')[1].length > 2) {
      newErrors.amount = 'Maximum 2 decimal places allowed.';
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dueDate.trim()) {
      newErrors.dueDate = 'Due date is required (YYYY-MM-DD).';
    } else if (!dateRegex.test(dueDate.trim())) {
      newErrors.dueDate = 'Please enter date in YYYY-MM-DD format.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveLoan = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      let receiptPayload;
      if (receiptImage) {
        const uriParts = receiptImage.uri.split('.');
        const fileType = uriParts[uriParts.length - 1];
        receiptPayload = {
          uri: receiptImage.uri,
          name: `receipt_${Date.now()}.${fileType}`,
          type: `image/${fileType}`
        };
      }

      await api.createLoan({
        friendName: friendName.trim(),
        amount: parseFloat(amount),
        dueDate: dueDate.trim(),
        receipt: receiptPayload
      });

      // Navigate back to Dashboard
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save loan entry.');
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
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Text style={styles.backText}>← Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.title}>New Loan Entry</Text>
            <View style={{ width: 60 }} />
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            <Input
              label="Friend's Name"
              placeholder="e.g. Rahul Sharma"
              value={friendName}
              onChangeText={(text) => {
                setFriendName(text);
                if (errors.friendName) setErrors((prev) => ({ ...prev, friendName: '' }));
              }}
              error={errors.friendName}
            />

            <Input
              label="Loan Amount (INR)"
              prefix="₹ "
              placeholder="2500"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={(text) => {
                setAmount(text);
                if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
              }}
              error={errors.amount}
            />

            <Input
              label="Repayment Due Date"
              placeholder="YYYY-MM-DD"
              value={dueDate}
              onChangeText={(text) => {
                setDueDate(text);
                if (errors.dueDate) setErrors((prev) => ({ ...prev, dueDate: '' }));
              }}
              error={errors.dueDate}
            />

            {/* Quick Date Presets */}
            <Text style={styles.presetLabel}>Quick Select Due Date:</Text>
            <View style={styles.presetsRow}>
              <TouchableOpacity
                onPress={() => setPresetDate(7)}
                style={styles.presetChip}
                activeOpacity={0.7}
              >
                <Text style={styles.presetText}>+7 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPresetDate(15)}
                style={styles.presetChip}
                activeOpacity={0.7}
              >
                <Text style={styles.presetText}>+15 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPresetDate(30)}
                style={styles.presetChip}
                activeOpacity={0.7}
              >
                <Text style={styles.presetText}>+30 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPresetDate(-5)}
                style={[styles.presetChip, styles.presetChipOverdue]}
                activeOpacity={0.7}
              >
                <Text style={[styles.presetText, styles.presetTextOverdue]}>Past Due (-5d)</Text>
              </TouchableOpacity>
            </View>

            {/* Optional Receipt Attachment */}
            <View style={styles.receiptSection}>
              <Text style={styles.sectionLabel}>Receipt Photo (Optional Bonus)</Text>
              {receiptImage ? (
                <View style={styles.imagePreviewContainer}>
                  <Image source={{ uri: receiptImage.uri }} style={styles.previewImage} />
                  <TouchableOpacity
                    onPress={() => setReceiptImage(null)}
                    style={styles.removeImageButton}
                  >
                    <Text style={styles.removeImageText}>✕ Remove</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={handlePickImage}
                  style={styles.uploadPlaceholder}
                  activeOpacity={0.7}
                >
                  <Text style={styles.uploadIcon}>📷</Text>
                  <Text style={styles.uploadTitle}>Attach Receipt or Bill Photo</Text>
                  <Text style={styles.uploadSubtitle}>Supports JPG, PNG up to 5MB</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Submit Button */}
            <Button
              title="Save Loan Entry"
              onPress={handleSaveLoan}
              loading={loading}
              disabled={loading}
              style={styles.submitButton}
            />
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
    padding: 20
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 8
  },
  backText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '600'
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text
  },
  formCard: {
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
  presetLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20
  },
  presetChip: {
    backgroundColor: colors.cardSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12
  },
  presetChipOverdue: {
    backgroundColor: colors.overdueLight,
    borderColor: colors.overdue
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text
  },
  presetTextOverdue: {
    color: colors.overdueDark
  },
  receiptSection: {
    marginTop: 8,
    marginBottom: 24
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8
  },
  uploadPlaceholder: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    backgroundColor: colors.cardSecondary
  },
  uploadIcon: {
    fontSize: 24,
    marginBottom: 6
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text
  },
  uploadSubtitle: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2
  },
  imagePreviewContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative'
  },
  previewImage: {
    width: '100%',
    height: 140,
    borderRadius: 12
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  removeImageText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600'
  },
  submitButton: {
    marginTop: 8
  }
});
