import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  ActivityIndicator,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { api } from '../services/api';
import { Loan } from '../types';

interface AddActionSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelectAddLoan: () => void;
  onSelectLoanForRepayment: (loanId: number) => void;
}

export const AddActionSheet: React.FC<AddActionSheetProps> = ({
  visible,
  onClose,
  onSelectAddLoan,
  onSelectLoanForRepayment
}) => {
  const { colors, isDark } = useTheme();
  const { formatAmount } = useCurrency();

  // Mode: 'menu' (initial 2 choices) | 'select_loan' (picker for loans to repay)
  const [viewMode, setViewMode] = useState<'menu' | 'select_loan'>('menu');
  const [pendingLoans, setPendingLoans] = useState<Loan[]>([]);
  const [loadingLoans, setLoadingLoans] = useState(false);

  useEffect(() => {
    if (visible) {
      setViewMode('menu');
      fetchPendingLoans();
    }
  }, [visible]);

  const fetchPendingLoans = async () => {
    try {
      setLoadingLoans(true);
      const res = await api.getLoans();
      const all: Loan[] = res.loans || res.items || [];
      const pending = all.filter((l) => l.status === 'pending');
      setPendingLoans(pending);
    } catch (err) {
      console.warn('[AddActionSheet] Could not load pending loans:', err);
    } finally {
      setLoadingLoans(false);
    }
  };

  const handleStartRepayment = () => {
    if (pendingLoans.length === 0) {
      // If no pending loans, show the picker with empty state
      setViewMode('select_loan');
    } else {
      setViewMode('select_loan');
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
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
              {/* Top Grabber Handle */}
              <View style={styles.grabberWrapper}>
                <View style={[styles.grabber, { backgroundColor: colors.border }]} />
              </View>

              {viewMode === 'menu' ? (
                /* Main Action Sheet Options */
                <View style={styles.contentWrap}>
                  <View style={styles.sheetHeader}>
                    <Text style={[styles.sheetTitle, { color: colors.text }]}>
                      Quick Action
                    </Text>
                    <Text style={[styles.sheetSubtitle, { color: colors.textSecondary }]}>
                      Choose what you would like to record in MiniLedger
                    </Text>
                  </View>

                  <View style={styles.actionsList}>
                    {/* Option 1: Add New Loan */}
                    <TouchableOpacity
                      style={[
                        styles.actionCard,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border
                        }
                      ]}
                      onPress={() => {
                        onClose();
                        onSelectAddLoan();
                      }}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.actionIconBox, { backgroundColor: colors.primaryLight }]}>
                        <Ionicons name="send" size={24} color={colors.primary} />
                      </View>
                      <View style={styles.actionTextBox}>
                        <Text style={[styles.actionTitle, { color: colors.text }]}>
                          Add a New Loan
                        </Text>
                        <Text style={[styles.actionDescription, { color: colors.textSecondary }]}>
                          Record money lent to a friend with due dates & receipts
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>

                    {/* Option 2: Record Repayment */}
                    <TouchableOpacity
                      style={[
                        styles.actionCard,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border
                        }
                      ]}
                      onPress={handleStartRepayment}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.actionIconBox, { backgroundColor: colors.repaidLight }]}>
                        <Ionicons name="wallet" size={24} color={colors.repaid} />
                      </View>
                      <View style={styles.actionTextBox}>
                        <View style={styles.titleBadgeRow}>
                          <Text style={[styles.actionTitle, { color: colors.text }]}>
                            Record a Repayment
                          </Text>
                          {pendingLoans.length > 0 && (
                            <View style={[styles.countBadge, { backgroundColor: colors.pendingLight }]}>
                              <Text style={[styles.countBadgeText, { color: colors.pendingDark }]}>
                                {pendingLoans.length} active
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.actionDescription, { color: colors.textSecondary }]}>
                          Log a full or partial installment payment from a friend
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>

                  {/* Cancel Button */}
                  <TouchableOpacity
                    style={[styles.cancelButton, { borderColor: colors.border }]}
                    onPress={onClose}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.cancelButtonText, { color: colors.textSecondary }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                /* Select Loan Sub-view for Repayment */
                <View style={styles.contentWrap}>
                  <View style={styles.loanPickerHeader}>
                    <TouchableOpacity
                      style={[styles.backButton, { backgroundColor: colors.surfaceElevated }]}
                      onPress={() => setViewMode('menu')}
                    >
                      <Ionicons name="arrow-back" size={20} color={colors.text} />
                    </TouchableOpacity>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.sheetTitle, { color: colors.text }]}>
                        Select Loan to Repay
                      </Text>
                      <Text style={[styles.sheetSubtitle, { color: colors.textSecondary }]}>
                        Tap a loan to record full or partial payment
                      </Text>
                    </View>
                  </View>

                  {loadingLoans ? (
                    <View style={styles.loadingBox}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                        Loading active loans...
                      </Text>
                    </View>
                  ) : pendingLoans.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <Ionicons name="checkmark-circle-outline" size={38} color={colors.primary} style={{ marginBottom: 10 }} />
                      <Text style={[styles.emptyTitle, { color: colors.text }]}>
                        All Caught Up!
                      </Text>
                      <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                        You don't have any outstanding loans awaiting repayment right now.
                      </Text>
                    </View>
                  ) : (
                    <ScrollView
                      style={styles.loanScrollView}
                      showsVerticalScrollIndicator={false}
                    >
                      {pendingLoans.map((loan) => (
                        <TouchableOpacity
                          key={loan.id}
                          style={[
                            styles.loanItemCard,
                            {
                              backgroundColor: colors.surfaceElevated,
                              borderColor: colors.border
                            }
                          ]}
                          onPress={() => {
                            onClose();
                            onSelectLoanForRepayment(loan.id);
                          }}
                          activeOpacity={0.7}
                        >
                          <View style={styles.loanItemLeft}>
                            <View
                              style={[
                                styles.loanAvatar,
                                {
                                  backgroundColor: colors.primaryLight
                                }
                              ]}
                            >
                              <Text style={[styles.loanAvatarText, { color: colors.primary }]}>
                                {loan.friendName.slice(0, 2).toUpperCase()}
                              </Text>
                            </View>
                            <View style={{ marginLeft: 12 }}>
                              <Text style={[styles.loanFriendName, { color: colors.text }]}>
                                {loan.friendName}
                              </Text>
                              <Text style={[styles.loanDueDate, { color: colors.textSecondary }]}>
                                Due {loan.dueDate}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.loanItemRight}>
                            <Text style={[styles.loanRemainAmt, { color: colors.primary }]}>
                              {formatAmount(loan.remainingAmount ?? loan.amount)}
                            </Text>
                            <Text style={[styles.loanRemainingLabel, { color: colors.textSecondary }]}>
                              Remaining
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}
                </View>
              )}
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
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: '85%'
  },
  grabberWrapper: {
    alignItems: 'center',
    paddingVertical: 12
  },
  grabber: {
    width: 44,
    height: 5,
    borderRadius: 3
  },
  contentWrap: {
    paddingTop: 4
  },
  sheetHeader: {
    marginBottom: 20
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3
  },
  sheetSubtitle: {
    fontSize: 13,
    marginTop: 4
  },
  actionsList: {
    gap: 12
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1
  },
  actionIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14
  },
  actionTextBox: {
    flex: 1
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '700'
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700'
  },
  actionDescription: {
    fontSize: 12,
    marginTop: 3,
    lineHeight: 16
  },
  cancelButton: {
    marginTop: 18,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600'
  },
  loanPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center'
  },
  loadingBox: {
    paddingVertical: 40,
    alignItems: 'center'
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20
  },
  emptyEmoji: {
    fontSize: 38,
    marginBottom: 10
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700'
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6
  },
  loanScrollView: {
    maxHeight: 320
  },
  loanItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10
  },
  loanItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },
  loanAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center'
  },
  loanAvatarText: {
    fontSize: 14,
    fontWeight: '700'
  },
  loanFriendName: {
    fontSize: 15,
    fontWeight: '700'
  },
  loanDueDate: {
    fontSize: 12,
    marginTop: 2
  },
  loanItemRight: {
    alignItems: 'flex-end'
  },
  loanRemainAmt: {
    fontSize: 15,
    fontWeight: '800'
  },
  loanRemainingLabel: {
    fontSize: 10,
    marginTop: 2
  }
});
