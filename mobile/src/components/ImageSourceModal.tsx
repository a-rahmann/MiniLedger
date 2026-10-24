import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

interface ImageSourceModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  showRemoveOption?: boolean;
  onClose: () => void;
  onSelectCamera: () => void;
  onSelectGallery: () => void;
  onRemove?: () => void;
}

export const ImageSourceModal: React.FC<ImageSourceModalProps> = ({
  visible,
  title = 'Attach Receipt / Bill',
  subtitle = 'Choose how you want to add the image',
  showRemoveOption = false,
  onClose,
  onSelectCamera,
  onSelectGallery,
  onRemove
}) => {
  const { colors, isDark } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.sheetContainer,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border
                }
              ]}
            >
              {/* Header */}
              <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <View>
                  <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
                  <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                    {subtitle}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: colors.cardSecondary }]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Options */}
              <View style={styles.optionsList}>
                {/* 1. Take Photo with Camera */}
                <TouchableOpacity
                  style={[
                    styles.optionItem,
                    {
                      backgroundColor: colors.cardSecondary,
                      borderColor: colors.border
                    }
                  ]}
                  onPress={() => {
                    onClose();
                    setTimeout(onSelectCamera, 200);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.iconWrap, { backgroundColor: colors.primaryLight }]}>
                    <Ionicons name="camera" size={22} color={colors.primary} />
                  </View>
                  <View style={styles.optionTextContainer}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>
                      Take Photo with Camera
                    </Text>
                    <Text style={[styles.optionDesc, { color: colors.textSecondary }]}>
                      Snap a photo of the bill then and there
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </TouchableOpacity>

                {/* 2. Choose from Photo Library / Gallery */}
                <TouchableOpacity
                  style={[
                    styles.optionItem,
                    {
                      backgroundColor: colors.cardSecondary,
                      borderColor: colors.border
                    }
                  ]}
                  onPress={() => {
                    onClose();
                    setTimeout(onSelectGallery, 200);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.iconWrap, { backgroundColor: colors.primaryLight }]}>
                    <Ionicons name="images" size={22} color={colors.primary} />
                  </View>
                  <View style={styles.optionTextContainer}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>
                      Choose from Gallery
                    </Text>
                    <Text style={[styles.optionDesc, { color: colors.textSecondary }]}>
                      Select an existing photo from your device
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </TouchableOpacity>

                {/* 3. Optional Remove Option */}
                {showRemoveOption && onRemove && (
                  <TouchableOpacity
                    style={[
                      styles.optionItem,
                      {
                        backgroundColor: colors.overdueLight,
                        borderColor: colors.overdue
                      }
                    ]}
                    onPress={() => {
                      onClose();
                      setTimeout(onRemove, 200);
                    }}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.iconWrap,
                        {
                          backgroundColor: isDark
                            ? 'rgba(239, 68, 68, 0.25)'
                            : 'rgba(220, 38, 38, 0.15)'
                        }
                      ]}
                    >
                      <Ionicons name="trash-outline" size={20} color={colors.overdue} />
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, { color: colors.overdue }]}>
                        Remove Photo
                      </Text>
                      <Text style={[styles.optionDesc, { color: colors.textSecondary }]}>
                        Delete current photo
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {/* Cancel Button */}
              <TouchableOpacity
                style={[
                  styles.cancelBtn,
                  {
                    backgroundColor: colors.cardSecondary,
                    borderColor: colors.border
                  }
                ]}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text style={[styles.cancelBtnText, { color: colors.textSecondary }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  sheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1
  },
  title: {
    fontSize: 18,
    fontWeight: '700'
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  optionsList: {
    marginVertical: 16,
    gap: 12
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center'
  },
  optionTextContainer: {
    flex: 1
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '700'
  },
  optionDesc: {
    fontSize: 12,
    marginTop: 2
  },
  cancelBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600'
  }
});
