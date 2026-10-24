import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Image,
  ActivityIndicator,
  BackHandler
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { showThemedAlert } from '../context/AlertContext';
import { ImageSourceModal } from './ImageSourceModal';
import { takePhotoWithCamera, pickImageFromGallery } from '../utils/imagePickerHelper';
import { FinancialSummary, CurrencyItem } from '../types';
import { api } from '../services/api';
import { useWalkthrough } from '../context/WalkthroughContext';
import { Input } from './Input';
import { Button } from './Button';
import { WalkthroughTarget } from './WalkthroughTarget';

interface ProfileModalProps {
  visible: boolean;
  summary: FinancialSummary | null;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  visible,
  summary,
  onClose
}) => {
  const { user, logout, updateUserProfile } = useAuth();
  const { themePreference, setThemePreference, isDark, colors } = useTheme();
  const { currency, currencies, setCurrency } = useCurrency();
  const { replayWalkthrough } = useWalkthrough();

  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showPhotoSourceModal, setShowPhotoSourceModal] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.name || '');
      setEmail(user.email || '');
    }
  }, [user, visible]);

  const handleUpdatePhotoFromAsset = async (asset: any) => {
    if (!asset || !asset.base64) return;
    setUploadingPhoto(true);
    try {
      await updateUserProfile({
        profilePhotoBase64: asset.base64
      });
      showThemedAlert('Success', 'Profile photo updated successfully!', [{ text: 'OK' }], 'success');
    } catch (uploadErr: any) {
      showThemedAlert('Error', uploadErr.message || 'Failed to update profile photo.', [{ text: 'OK' }], 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleTakePhoto = async () => {
    const asset = await takePhotoWithCamera({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7
    });
    if (asset) {
      await handleUpdatePhotoFromAsset(asset);
    }
  };

  const handlePickFromGallery = async () => {
    const asset = await pickImageFromGallery({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7
    });
    if (asset) {
      await handleUpdatePhotoFromAsset(asset);
    }
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    try {
      await updateUserProfile({ removeProfilePhoto: true });
      showThemedAlert('Success', 'Profile photo removed.', [{ text: 'OK' }], 'success');
    } catch (err: any) {
      showThemedAlert('Error', err.message || 'Could not remove photo.', [{ text: 'OK' }], 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await updateUserProfile({
        name: displayName.trim() || undefined,
        email: email.trim() || undefined
      });
      setIsEditing(false);
      showThemedAlert('Success', 'Profile details updated successfully!', [{ text: 'OK' }], 'success');
    } catch (err: any) {
      showThemedAlert('Error', err.message || 'Failed to update profile details.', [{ text: 'OK' }], 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    onClose();
    setTimeout(() => {
      showThemedAlert(
        'Log Out',
        'Are you sure you want to log out of MiniLedger?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Log Out',
            style: 'destructive',
            onPress: () => logout()
          }
        ],
        'confirm'
      );
    }, 200);
  };

  // Avatar initials from name or phone number
  const avatarInitials = user?.name
    ? user.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('')
    : user?.phoneNumber
    ? user.phoneNumber.slice(-2)
    : 'ML';

  const profilePhotoUrl = api.getProfilePhotoUrl(user?.profilePhoto);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!visible) return null;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 5000 }]} pointerEvents="box-none">
      {/* Semi-transparent Backdrop */}
      <TouchableOpacity
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        activeOpacity={1}
        onPress={onClose}
      />
      <View style={[styles.modalOverlay, { backgroundColor: 'transparent' }]} pointerEvents="box-none">
        <View style={[styles.modalContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {/* Header */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Profile & Settings</Text>
              <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                Personal details and app preferences
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeIconBtn, { backgroundColor: colors.cardSecondary }]}>
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* User Profile Card */}
            <View style={{ marginBottom: 16 }}>
              <WalkthroughTarget
                id="settings-profile-card"
                style={[styles.profileCard, { backgroundColor: colors.cardSecondary, borderColor: colors.border, marginBottom: 0 }]}
              >
                <TouchableOpacity
                  onPress={() => setShowPhotoSourceModal(true)}
                  activeOpacity={0.8}
                  style={styles.avatarTouchable}
                >
                  <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
                    {profilePhotoUrl ? (
                      <Image source={{ uri: profilePhotoUrl }} style={styles.avatarImage} />
                    ) : (
                      <Text style={styles.avatarText}>{avatarInitials}</Text>
                    )}
                    {uploadingPhoto && (
                      <View style={styles.photoLoadingOverlay}>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      </View>
                    )}
                  </View>
                  <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: colors.card }]}>
                    <Ionicons name="camera" size={12} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>

                <View style={styles.profileInfo}>
                  <View style={styles.nameHeaderRow}>
                    <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
                      {user?.name || 'MiniLedger Member'}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setIsEditing(!isEditing)}
                      style={[styles.editProfileBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {!isEditing && <Ionicons name="pencil-outline" size={12} color={colors.primary} />}
                        <Text style={[styles.editProfileBtnText, { color: colors.primary }]}>
                          {isEditing ? 'Cancel' : 'Edit'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                  <Text style={[styles.userPhone, { color: colors.textSecondary }]}>
                    {user?.phoneNumber || '+91 ••••• •••••'}
                  </Text>
                  {Boolean(user?.email) && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                      <Ionicons name="mail-outline" size={13} color={colors.textSecondary} />
                      <Text style={[styles.userEmail, { color: colors.textSecondary, marginTop: 0 }]} numberOfLines={1}>
                        {user?.email}
                      </Text>
                    </View>
                  )}
                  <View style={[styles.badge, { backgroundColor: colors.primaryLight }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons name="checkmark-circle" size={12} color={colors.primaryText} />
                      <Text style={[styles.badgeText, { color: colors.primaryText }]}>Active Account</Text>
                    </View>
                  </View>
                </View>
              </WalkthroughTarget>
            </View>

            {/* Edit Profile Form (Expandable) */}
            {isEditing && (
              <View style={[styles.editFormBox, { backgroundColor: colors.cardSecondary, borderColor: colors.primary }]}>
                <Text style={[styles.editFormTitle, { color: colors.text }]}>Edit Personal Details</Text>
                <Input
                  label={`Display Name (${displayName.length}/50)`}
                  placeholder="e.g. Abdul"
                  value={displayName}
                  onChangeText={(text) => setDisplayName(text.slice(0, 50))}
                  maxLength={50}
                />
                <Input
                  label={`Email / Note (${email.length}/80)`}
                  placeholder="e.g. abdul@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={(text) => setEmail(text.slice(0, 80))}
                  maxLength={80}
                />
                <Button
                  title="Save Profile"
                  onPress={handleSaveProfile}
                  loading={saving}
                  disabled={saving}
                  style={styles.saveProfileBtn}
                />
              </View>
            )}

            {/* Financial Overview Mini Stats */}
            {summary && (
              <View style={[styles.statsRow, { borderColor: colors.border }]}>
                <View style={styles.statBox}>
                  <Text style={[styles.statValue, { color: colors.primary }]}>{summary.loanCount}</Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Loans</Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                <View style={styles.statBox}>
                  <Text style={[styles.statValue, { color: colors.repaid }]}>{summary.repaidCount}</Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Settled</Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                <View style={styles.statBox}>
                  <Text style={[styles.statValue, { color: colors.pending }]}>{summary.pendingCount}</Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Active</Text>
                </View>
              </View>
            )}

            {/* Settings Section */}
            {/* Theme Preference Setting (System, Light, Dark) */}
            <View style={{ marginBottom: 10 }}>
              <WalkthroughTarget
                id="settings-appearance-section"
                style={[styles.settingItemCol, { backgroundColor: colors.cardSecondary, borderColor: colors.border, marginBottom: 0 }]}
              >
                <View style={styles.settingItemHeader}>
                  <View style={styles.settingLeft}>
                    <View style={[styles.settingIconWrap, { backgroundColor: isDark ? 'rgba(32, 180, 134, 0.16)' : 'rgba(8, 127, 91, 0.12)' }]}>
                      <Ionicons
                        name={themePreference === 'system' ? 'phone-portrait-outline' : isDark ? 'moon-outline' : 'sunny-outline'}
                        size={18}
                        color={colors.primary}
                      />
                    </View>
                    <View>
                      <Text style={[styles.settingTitle, { color: colors.text }]}>Appearance & Theme</Text>
                      <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>
                        {themePreference === 'system'
                          ? `System Default (${isDark ? 'Dark Mode' : 'Light Mode'})`
                          : themePreference === 'dark'
                          ? 'Dark Mode (Midnight Navy & Sapphire)'
                          : 'Light Mode (Silver-White & Sapphire)'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 3-way Segmented Control */}
                <View style={[styles.themeSegmentContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <TouchableOpacity
                    style={[
                      styles.themeSegmentBtn,
                      themePreference === 'system' && { backgroundColor: colors.primary }
                    ]}
                    onPress={() => setThemePreference('system')}
                    activeOpacity={0.7}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons
                        name="phone-portrait-outline"
                        size={13}
                        color={themePreference === 'system' ? colors.activeTabText : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.themeSegmentText,
                          { color: themePreference === 'system' ? colors.activeTabText : colors.textSecondary },
                          themePreference === 'system' && { fontWeight: '700' }
                        ]}
                      >
                        System
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.themeSegmentBtn,
                      themePreference === 'light' && { backgroundColor: colors.primary }
                    ]}
                    onPress={() => setThemePreference('light')}
                    activeOpacity={0.7}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons
                        name="sunny-outline"
                        size={13}
                        color={themePreference === 'light' ? colors.activeTabText : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.themeSegmentText,
                          { color: themePreference === 'light' ? colors.activeTabText : colors.textSecondary },
                          themePreference === 'light' && { fontWeight: '700' }
                        ]}
                      >
                        Light
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.themeSegmentBtn,
                      themePreference === 'dark' && { backgroundColor: colors.primary }
                    ]}
                    onPress={() => setThemePreference('dark')}
                    activeOpacity={0.7}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons
                        name="moon-outline"
                        size={13}
                        color={themePreference === 'dark' ? colors.activeTabText : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.themeSegmentText,
                          { color: themePreference === 'dark' ? colors.activeTabText : colors.textSecondary },
                          themePreference === 'dark' && { fontWeight: '700' }
                        ]}
                      >
                        Dark
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </WalkthroughTarget>
            </View>

            {/* Currency Standard Setting (Interactive Selector) */}
            <View style={{ marginBottom: 10 }}>
              <WalkthroughTarget id="settings-currency-item" style={{ borderRadius: 12 }}>
                <TouchableOpacity
                  style={[styles.settingItem, { backgroundColor: colors.cardSecondary, borderColor: colors.border, marginBottom: 0 }]}
                  onPress={() => setShowCurrencyModal(true)}
                  activeOpacity={0.8}
                >
                  <View style={styles.settingLeft}>
                    <View style={[styles.settingIconWrap, { backgroundColor: 'rgba(5, 150, 105, 0.15)' }]}>
                      <Text style={styles.settingIcon}>{currency.symbol}</Text>
                    </View>
                    <View>
                      <Text style={[styles.settingTitle, { color: colors.text }]}>Currency Standard</Text>
                      <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>
                        {currency.flag} {currency.name} ({currency.code})
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.currencyBadge, { backgroundColor: colors.primaryLight }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={[styles.currencyBadgeText, { color: colors.primaryText }]}>
                        {currency.symbol} {currency.code}
                      </Text>
                      <Ionicons name="chevron-down" size={13} color={colors.primaryText} />
                    </View>
                  </View>
                </TouchableOpacity>
              </WalkthroughTarget>
            </View>

            {/* Replay App Walkthrough */}
            <View style={{ marginBottom: 10 }}>
              <WalkthroughTarget id="settings-replay-item" style={{ borderRadius: 12 }}>
                <TouchableOpacity
                  style={[styles.settingItem, { backgroundColor: colors.cardSecondary, borderColor: colors.border, marginBottom: 0 }]}
                  onPress={() => {
                    onClose();
                    replayWalkthrough();
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.settingLeft}>
                    <View style={[styles.settingIconWrap, { backgroundColor: colors.primaryLight }]}>
                      <Ionicons name="compass-outline" size={18} color={colors.primary} />
                    </View>
                    <View>
                      <Text style={[styles.settingTitle, { color: colors.text }]}>Replay App Walkthrough</Text>
                      <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>
                        Take the guided interactive tour of MiniLedger again
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </WalkthroughTarget>
            </View>

            {/* App version */}
            <View style={[styles.settingItem, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconWrap, { backgroundColor: isDark ? 'rgba(165, 176, 167, 0.15)' : 'rgba(116, 125, 117, 0.15)' }]}>
                  <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                </View>
                <View>
                  <Text style={[styles.settingTitle, { color: colors.text }]}>Version</Text>
                  <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>MiniLedger Assessment v1.0.0</Text>
                </View>
              </View>
              <Text style={[styles.settingValue, { color: colors.textSecondary }]}>v1.0.0</Text>
            </View>

            {/* Log Out Button */}
            <TouchableOpacity
              style={[styles.logoutActionBtn, { borderColor: colors.overdue, backgroundColor: colors.overdueLight }]}
              onPress={handleLogout}
              activeOpacity={0.8}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="log-out-outline" size={18} color={colors.overdueDark} style={{ marginRight: 6 }} />
                <Text style={[styles.logoutActionText, { color: colors.overdueDark }]}>Log Out of MiniLedger</Text>
              </View>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>

      {/* Currency Selection Sheet Modal */}
      <Modal
        visible={showCurrencyModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCurrencyModal(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.currencySheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.currencyHeader, { borderBottomColor: colors.border }]}>
              <View>
                <Text style={[styles.currencySheetTitle, { color: colors.text }]}>Select Currency Standard</Text>
                <Text style={[styles.currencySheetSubtitle, { color: colors.textSecondary }]}>
                  Formats all balances and transactions
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowCurrencyModal(false)}
                style={[styles.closeIconBtn, { backgroundColor: colors.cardSecondary }]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }}>
              {currencies.map((item) => {
                const isSelected = item.code === currency.code;
                return (
                  <TouchableOpacity
                    key={item.code}
                    style={[
                      styles.currencyRow,
                      {
                        backgroundColor: isSelected ? colors.primaryLight : 'transparent',
                        borderColor: colors.border
                      }
                    ]}
                    onPress={() => {
                      setCurrency(item.code);
                      setShowCurrencyModal(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.currencyRowLeft}>
                      <Text style={styles.currencyFlag}>{item.flag}</Text>
                      <View>
                        <Text style={[styles.currencyCodeName, { color: colors.text }]}>
                          {item.name} ({item.code})
                        </Text>
                        <Text style={[styles.currencySymbolSmall, { color: colors.textSecondary }]}>
                          Symbol standard: {item.symbol}
                        </Text>
                      </View>
                    </View>
                    {isSelected && (
                      <View style={[styles.selectedCheck, { backgroundColor: colors.primary }]}>
                        <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Profile Photo Source Bottom Sheet (Camera or Gallery) */}
      <ImageSourceModal
        visible={showPhotoSourceModal}
        title="Profile Picture"
        subtitle="Take a photo with camera or choose from gallery"
        showRemoveOption={Boolean(user?.profilePhoto)}
        onClose={() => setShowPhotoSourceModal(false)}
        onSelectCamera={handleTakePhoto}
        onSelectGallery={handlePickFromGallery}
        onRemove={handleRemovePhoto}
      />
    </View>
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
    maxHeight: '92%',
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
  scrollContent: {
    paddingBottom: 24
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16
  },
  avatarTouchable: {
    position: 'relative',
    marginRight: 14
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30
  },
  photoLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cameraBadgeIcon: {
    fontSize: 10
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF'
  },
  profileInfo: {
    flex: 1
  },
  nameHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    flex: 1,
    marginRight: 8
  },
  editProfileBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1
  },
  editProfileBtnText: {
    fontSize: 12,
    fontWeight: '700'
  },
  userPhone: {
    fontSize: 13,
    marginTop: 2
  },
  userEmail: {
    fontSize: 12,
    marginTop: 2
  },
  badge: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginTop: 6
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700'
  },
  editFormBox: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 16
  },
  editFormTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12
  },
  saveProfileBtn: {
    marginTop: 6
  },
  statsRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 20
  },
  statBox: {
    flex: 1,
    alignItems: 'center'
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800'
  },
  statLabel: {
    fontSize: 11,
    marginTop: 2
  },
  statDivider: {
    width: 1,
    height: '80%',
    alignSelf: 'center'
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 10
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8
  },
  settingIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  settingIcon: {
    fontSize: 18,
    fontWeight: '700'
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '700'
  },
  settingDesc: {
    fontSize: 11,
    marginTop: 1
  },
  settingValue: {
    fontSize: 13,
    fontWeight: '700'
  },
  currencyBadge: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  currencyBadgeText: {
    fontSize: 12,
    fontWeight: '800'
  },
  settingItemCol: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10
  },
  settingItemHeader: {
    marginBottom: 12
  },
  themeSegmentContainer: {
    flexDirection: 'row',
    borderRadius: 9999,
    borderWidth: 1,
    padding: 3,
    gap: 4
  },
  themeSegmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center'
  },
  themeSegmentText: {
    fontSize: 12,
    fontWeight: '600'
  },
  logoutActionBtn: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  logoutActionText: {
    fontSize: 14,
    fontWeight: '700'
  },
  currencySheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24
  },
  currencyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    marginBottom: 10
  },
  currencySheetTitle: {
    fontSize: 18,
    fontWeight: '800'
  },
  currencySheetSubtitle: {
    fontSize: 12,
    marginTop: 2
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginVertical: 4
  },
  currencyRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },
  currencyFlag: {
    fontSize: 24,
    marginRight: 12
  },
  currencyCodeName: {
    fontSize: 14,
    fontWeight: '700'
  },
  currencySymbolSmall: {
    fontSize: 12,
    marginTop: 2
  },
  selectedCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center'
  },
  selectedCheckText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800'
  }
});
