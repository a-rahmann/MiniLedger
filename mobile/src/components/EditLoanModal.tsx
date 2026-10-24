import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Input } from './Input';
import { Button } from './Button';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { showThemedAlert } from '../context/AlertContext';
import { ImageSourceModal } from './ImageSourceModal';
import { takePhotoWithCamera, pickImageFromGallery } from '../utils/imagePickerHelper';
import { api } from '../services/api';
import { Loan } from '../types';

interface EditLoanModalProps {
  visible: boolean;
  loan: Loan | null;
  onClose: () => void;
  onSuccess: (updatedLoan: Loan) => void;
  onDelete?: (loan: Loan) => void;
}

export const EditLoanModal: React.FC<EditLoanModalProps> = ({
  visible,
  loan,
  onClose,
  onSuccess,
  onDelete
}) => {
  const { colors, isDark } = useTheme();
  const { currency } = useCurrency();

  const [friendName, setFriendName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [existingReceiptUrl, setExistingReceiptUrl] = useState<string | null>(null);
  const [newReceiptImage, setNewReceiptImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [removeReceipt, setRemoveReceipt] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (loan) {
      setFriendName(loan.friendName);
      setAmount(loan.amount.toString());
      setDueDate(loan.dueDate);
      setDescription(loan.description || '');
      setExistingReceiptUrl(loan.receiptPath ? api.getReceiptUrl(loan.id) : null);
      setNewReceiptImage(null);
      setRemoveReceipt(false);
      setErrors({});
    }
  }, [loan, visible]);

  if (!loan) return null;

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

  const handleTakePhoto = async () => {
    const asset = await takePhotoWithCamera({
      allowsEditing: false,
      quality: 0.7
    });
    if (asset) {
      setNewReceiptImage(asset);
      setRemoveReceipt(false);
    }
  };

  const handlePickFromGallery = async () => {
    const asset = await pickImageFromGallery({
      allowsEditing: false,
      quality: 0.7
    });
    if (asset) {
      setNewReceiptImage(asset);
      setRemoveReceipt(false);
    }
  };

  const handleSave = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      const res = await api.updateLoan(loan.id, {
        friendName: friendName.trim(),
        amount: parseFloat(amount),
        dueDate: dueDate.trim(),
        description: description.trim() || null,
        removeReceipt: removeReceipt,
        ...(newReceiptImage ? {
          receiptBase64: newReceiptImage.base64 || undefined,
          receiptMimeType: newReceiptImage.mimeType || 'image/jpeg',
          receiptFileName: newReceiptImage.fileName || `receipt_${Date.now()}.jpg`
        } : {})
      });

      onSuccess(res.loan);
      onClose();
    } catch (err: any) {
      showThemedAlert('Update Failed', err.message || 'Could not update loan details.', [{ text: 'OK' }], 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {/* Header */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Edit Loan</Text>
              <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                Update details for loan #{loan.id}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeIconBtn, { backgroundColor: colors.cardSecondary }]}>
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.formScroll} showsVerticalScrollIndicator={false}>
            {/* Friend Name */}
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

            {/* Amount */}
            <Input
              label={`Loan Amount (${currency.code})`}
              prefix={`${currency.symbol} `}
              placeholder="0.00"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={(text) => {
                setAmount(text);
                if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
              }}
              error={errors.amount}
            />

            {/* Due Date */}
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

            {/* Quick Presets */}
            <View style={styles.presetsRow}>
              <Text style={[styles.presetLabel, { color: colors.textSecondary }]}>Quick Select:</Text>
              {[
                { label: '+7 Days', days: 7 },
                { label: '+14 Days', days: 14 },
                { label: '+30 Days', days: 30 }
              ].map((preset) => (
                <TouchableOpacity
                  key={preset.label}
                  style={[styles.presetChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                  onPress={() => setPresetDate(preset.days)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.presetChipText, { color: colors.primary }]}>{preset.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Description */}
            <Input
              label="Description / Purpose (Optional)"
              placeholder="e.g. Split for dinner, electricity bill"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              style={styles.textArea}
            />

            {/* Receipt Photo Attachment */}
            <View style={styles.receiptSection}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Receipt Photo (Optional)</Text>
              
              {newReceiptImage ? (
                <View style={[styles.imagePreviewContainer, { borderColor: colors.border }]}>
                  <Image source={{ uri: newReceiptImage.uri }} style={styles.previewImage} />
                  <View style={styles.imageActionButtons}>
                    <TouchableOpacity
                      onPress={() => setShowImageModal(true)}
                      style={[styles.smallBtn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="camera-outline" size={13} color={colors.primary} />
                        <Text style={[styles.smallBtnText, { color: colors.primary }]}>Change</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setNewReceiptImage(null)}
                      style={[styles.smallBtn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="close" size={13} color={colors.overdue} />
                        <Text style={[styles.smallBtnText, { color: colors.overdue }]}>Cancel</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : existingReceiptUrl && !removeReceipt ? (
                <View style={[styles.imagePreviewContainer, { borderColor: colors.border }]}>
                  <Image source={{ uri: existingReceiptUrl }} style={styles.previewImage} />
                  <View style={styles.imageActionButtons}>
                    <TouchableOpacity
                      onPress={() => setShowImageModal(true)}
                      style={[styles.smallBtn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="camera-outline" size={13} color={colors.primary} />
                        <Text style={[styles.smallBtnText, { color: colors.primary }]}>Change</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setRemoveReceipt(true)}
                      style={[styles.smallBtn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="trash-outline" size={13} color={colors.overdue} />
                        <Text style={[styles.smallBtnText, { color: colors.overdue }]}>Remove</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => setShowImageModal(true)}
                  style={[styles.uploadPlaceholder, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                  activeOpacity={0.7}
                >
                  <View style={{ marginBottom: 6 }}>
                    <Ionicons name="camera-outline" size={24} color={colors.primary} />
                  </View>
                  <Text style={[styles.uploadTitle, { color: colors.text }]}>Attach or Change Receipt Photo</Text>
                  <Text style={[styles.uploadSubtitle, { color: colors.textSecondary }]}>Take a photo with camera or pick from gallery</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Action Buttons */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.cancelButton, { borderColor: colors.border, backgroundColor: colors.cardSecondary }]}
                disabled={loading}
              >
                <Text style={[styles.cancelButtonText, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <Button
                title="Save Changes"
                onPress={handleSave}
                loading={loading}
                disabled={loading}
                style={styles.saveButton}
              />
            </View>

            {/* Delete Option */}
            {onDelete && loan && (
              <TouchableOpacity
                onPress={() => onDelete(loan)}
                style={[
                  styles.deleteLoanButton,
                  {
                    backgroundColor: colors.overdueLight,
                    borderColor: colors.overdue
                  }
                ]}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="trash-outline" size={16} color={colors.overdue} />
                  <Text style={[styles.deleteLoanButtonText, { color: colors.overdue }]}>
                    Delete Loan Entry
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      {/* Image Source Modal */}
      <ImageSourceModal
        visible={showImageModal}
        title="Attach Receipt Photo"
        subtitle="Take a photo with camera or choose from gallery"
        onClose={() => setShowImageModal(false)}
        onSelectCamera={handleTakePhoto}
        onSelectGallery={handlePickFromGallery}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  modalContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '90%',
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1,
    marginBottom: 16
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800'
  },
  modalSubtitle: {
    fontSize: 13,
    marginTop: 2
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  closeIconText: {
    fontSize: 16,
    fontWeight: '700'
  },
  formScroll: {
    flexGrow: 0
  },
  presetsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap'
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: '600'
  },
  presetChip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '700'
  },
  textArea: {
    minHeight: 64,
    textAlignVertical: 'top'
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600'
  },
  saveButton: {
    flex: 2,
    height: 48
  },
  deleteLoanButton: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  deleteLoanButtonText: {
    fontSize: 14,
    fontWeight: '700'
  },
  receiptSection: {
    marginTop: 12,
    marginBottom: 8
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  uploadPlaceholder: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  uploadIcon: {
    fontSize: 24,
    marginBottom: 4
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2
  },
  uploadSubtitle: {
    fontSize: 11
  },
  imagePreviewContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    padding: 8
  },
  previewImage: {
    width: '100%',
    height: 140,
    borderRadius: 8,
    resizeMode: 'contain'
  },
  imageActionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8
  },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: '700'
  }
});
