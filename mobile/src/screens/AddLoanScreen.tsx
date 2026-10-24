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
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { showThemedAlert } from '../context/AlertContext';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { CalculatorModal } from '../components/CalculatorModal';
import { ImageSourceModal } from '../components/ImageSourceModal';
import { WalkthroughTarget } from '../components/WalkthroughTarget';
import { takePhotoWithCamera, pickImageFromGallery } from '../utils/imagePickerHelper';
import { api } from '../services/api';
import { companionQueue } from '../services/companionQueue';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddLoan'>;

export const AddLoanScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, isDark } = useTheme();
  const { currency } = useCurrency();

  const [friendName, setFriendName] = useState('');
  const [amount, setAmount] = useState(
    route.params?.initialAmount ? String(route.params.initialAmount) : ''
  );
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [receiptImage, setReceiptImage] = useState<ImagePicker.ImagePickerAsset | null>(null);

  const [loading, setLoading] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  React.useEffect(() => {
    if (route.params?.initialAmount) {
      setAmount(String(route.params.initialAmount));
    }
  }, [route.params?.initialAmount]);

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

  const handleTakePhoto = async () => {
    const asset = await takePhotoWithCamera({
      allowsEditing: false,
      quality: 0.7
    });
    if (asset) {
      setReceiptImage(asset);
    }
  };

  const handlePickFromGallery = async () => {
    const asset = await pickImageFromGallery({
      allowsEditing: false,
      quality: 0.7
    });
    if (asset) {
      setReceiptImage(asset);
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
        const fileType = uriParts[uriParts.length - 1] || 'jpg';
        receiptPayload = {
          base64: receiptImage.base64 || undefined,
          uri: receiptImage.uri,
          name: receiptImage.fileName || `receipt_${Date.now()}.${fileType}`,
          type: receiptImage.mimeType || `image/${fileType}`
        };
      }

      await api.createLoan({
        friendName: friendName.trim(),
        amount: parseFloat(amount),
        dueDate: dueDate.trim(),
        description: description.trim() || undefined,
        receipt: receiptPayload
      });

      // Promptly queue companion transaction confirmation (Priority 1)
      companionQueue.notifyTransaction({
        type: 'created',
        friendName: friendName.trim(),
        amount: parseFloat(amount)
      });

      // Navigate back to Dashboard
      navigation.goBack();
    } catch (err: any) {
      showThemedAlert('Error', err.message || 'Failed to save loan entry.', [{ text: 'OK' }], 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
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
              <Text style={[styles.backText, { color: colors.primary }]}>← Cancel</Text>
            </TouchableOpacity>
            <Text style={[styles.title, { color: colors.text }]}>New Loan Entry</Text>
            <View style={{ width: 60 }} />
          </View>

          {/* Form Card */}
          <WalkthroughTarget id="add-loan-form-container">
            <View style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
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

            <View style={styles.amountLabelRow}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Loan Amount ({currency.code})
              </Text>
              <TouchableOpacity
                onPress={() => setShowCalculator(true)}
                style={[styles.calcHelperBtn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="calculator-outline" size={13} color={colors.primary} />
                  <Text style={[styles.calcHelperBtnText, { color: colors.primary }]}>Calculator</Text>
                </View>
              </TouchableOpacity>
            </View>

            <Input
              prefix={`${currency.symbol} `}
              placeholder="1000"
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
            <Text style={[styles.presetLabel, { color: colors.textSecondary }]}>Quick Select Due Date:</Text>
            <View style={styles.presetsRow}>
              <TouchableOpacity
                onPress={() => setPresetDate(7)}
                style={[styles.presetChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                activeOpacity={0.7}
              >
                <Text style={[styles.presetText, { color: colors.primary }]}>+7 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPresetDate(15)}
                style={[styles.presetChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                activeOpacity={0.7}
              >
                <Text style={[styles.presetText, { color: colors.primary }]}>+15 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPresetDate(30)}
                style={[styles.presetChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                activeOpacity={0.7}
              >
                <Text style={[styles.presetText, { color: colors.primary }]}>+30 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPresetDate(-5)}
                style={[styles.presetChip, { backgroundColor: colors.overdueLight, borderColor: colors.overdue }]}
                activeOpacity={0.7}
              >
                <Text style={[styles.presetText, { color: colors.overdueDark }]}>Past Due (-5d)</Text>
              </TouchableOpacity>
            </View>

            {/* Description / Note */}
            <Input
              label="Description / Purpose (Optional)"
              placeholder="e.g. Split for dinner, electricity bill"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={2}
              style={styles.textArea}
            />

            {/* Optional Receipt Attachment */}
            <View style={styles.receiptSection}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Receipt or Bill Photo (Optional)</Text>
              {receiptImage ? (
                <View style={[styles.imagePreviewContainer, { borderColor: colors.border }]}>
                  <Image source={{ uri: receiptImage.uri }} style={styles.previewImage} />
                  <View style={styles.receiptActionRow}>
                    <TouchableOpacity
                      onPress={() => setShowImageModal(true)}
                      style={[styles.receiptActionBtn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="camera-outline" size={15} color={colors.primary} />
                      <Text style={[styles.receiptActionText, { color: colors.primary }]}>Change Photo</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setReceiptImage(null)}
                      style={[styles.receiptActionBtn, { backgroundColor: colors.overdueLight, borderColor: colors.overdue }]}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="trash-outline" size={15} color={colors.overdue} />
                      <Text style={[styles.receiptActionText, { color: colors.overdue }]}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => setShowImageModal(true)}
                  style={[styles.uploadPlaceholder, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                  activeOpacity={0.7}
                >
                  <View style={[styles.uploadIconCircle, { backgroundColor: colors.primaryLight }]}>
                    <Ionicons name="camera-outline" size={24} color={colors.primary} />
                  </View>
                  <Text style={[styles.uploadTitle, { color: colors.text }]}>Attach Receipt or Bill Photo</Text>
                  <Text style={[styles.uploadSubtitle, { color: colors.textSecondary }]}>
                    Take a photo with camera or choose from gallery
                  </Text>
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
        </WalkthroughTarget>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Inbuilt Calculator Modal */}
      <CalculatorModal
        visible={showCalculator}
        onClose={() => setShowCalculator(false)}
        initialValue={parseFloat(amount) || undefined}
        onSelectAmount={(val) => {
          setAmount(String(val));
          if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
        }}
      />

      {/* Image Source Modal (Camera / Gallery) */}
      <ImageSourceModal
        visible={showImageModal}
        title="Attach Bill or Receipt"
        subtitle="Take a photo then and there or pick from gallery"
        onClose={() => setShowImageModal(false)}
        onSelectCamera={handleTakePhoto}
        onSelectGallery={handlePickFromGallery}
      />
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
    padding: 20,
    paddingBottom: 40
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 4
  },
  backText: {
    fontSize: 16,
    fontWeight: '700'
  },
  title: {
    fontSize: 20,
    fontWeight: '800'
  },
  formCard: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3
  },
  amountLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600'
  },
  calcHelperBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1
  },
  calcHelperBtnText: {
    fontSize: 11,
    fontWeight: '700'
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600'
  },
  textArea: {
    minHeight: 56,
    textAlignVertical: 'top'
  },
  receiptSection: {
    marginBottom: 20
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  uploadPlaceholder: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center'
  },
  uploadIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8
  },
  uploadTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2
  },
  uploadSubtitle: {
    fontSize: 12
  },
  imagePreviewContainer: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    padding: 8
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    resizeMode: 'cover'
  },
  receiptActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10
  },
  receiptActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6
  },
  receiptActionText: {
    fontSize: 13,
    fontWeight: '600'
  },
  submitButton: {
    marginTop: 8
  }
});
