import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Modal,
  Platform,
  KeyboardAvoidingView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { showThemedAlert } from '../context/AlertContext';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { EditLoanModal } from '../components/EditLoanModal';
import { ReceiptModal } from '../components/ReceiptModal';
import { CalculatorModal } from '../components/CalculatorModal';
import { WalkthroughTarget } from '../components/WalkthroughTarget';
import { api } from '../services/api';
import { companionQueue } from '../services/companionQueue';
import { Loan, RootStackParamList } from '../types';
import { formatDate } from '../utils/currency';

type Props = NativeStackScreenProps<RootStackParamList, 'LoanDetails'>;

export const LoanDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { loanId } = route.params;
  const { colors, isDark } = useTheme();
  const { currency, formatAmount } = useCurrency();

  const [loan, setLoan] = useState<Loan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [repaying, setRepaying] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);

  // Repayment Modal states (Option 1: Full vs Option 2: Installments)
  const [showRepaymentModal, setShowRepaymentModal] = useState(false);
  const [repaymentTab, setRepaymentTab] = useState<'full' | 'installment'>('full');
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [repaymentNotes, setRepaymentNotes] = useState('');
  const [showCalculator, setShowCalculator] = useState(false);

  const fetchLoanDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLoanById(loanId);
      setLoan(res.loan);

      // Pre-fetch receipt URL if receipt exists
      if (res.loan.receiptPath) {
        try {
          const url = await api.getReceiptUrlAsync(res.loan.id);
          setReceiptUrl(url);
        } catch {
          setReceiptUrl(api.getReceiptUrl(res.loan.id));
        }
      } else {
        setReceiptUrl(null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load loan details.');
    } finally {
      setLoading(false);
    }
  }, [loanId]);

  useEffect(() => {
    fetchLoanDetails();
  }, [fetchLoanDetails]);

  // Open repayment modal and initialize values
  const handleOpenRepayModal = () => {
    if (!loan || loan.status === 'repaid') return;
    const remaining = loan.remainingAmount !== undefined ? loan.remainingAmount : (loan.amount - (loan.paidAmount || 0));
    setRepaymentTab('full');
    setInstallmentAmount(String(Math.round(remaining / 2) || remaining));
    setRepaymentNotes('');
    setShowRepaymentModal(true);
  };

  // Execute full repayment (Option 1)
  const handleConfirmFullRepayment = async () => {
    if (!loan) return;
    setRepaying(true);
    try {
      const res = await api.markAsRepaid(loan.id, {
        notes: repaymentNotes.trim() || 'Paid full settlement'
      });
      setLoan(res.loan);
      setShowRepaymentModal(false);

      // Promptly queue companion transaction confirmation (Priority 1)
      companionQueue.notifyTransaction({
        type: 'full_repayment',
        friendName: loan.friendName,
        amount: loan.remainingAmount || loan.amount
      });

      showThemedAlert('Settled', `Loan for "${loan.friendName}" has been fully settled!`, [{ text: 'OK' }], 'success');
    } catch (err: any) {
      showThemedAlert('Repayment Failed', err.message || 'Could not record repayment.', [{ text: 'OK' }], 'error');
    } finally {
      setRepaying(false);
    }
  };

  // Execute installment repayment (Option 2)
  const handleConfirmInstallmentRepayment = async () => {
    if (!loan) return;
    const amountNum = parseFloat(installmentAmount);
    const remaining = loan.remainingAmount !== undefined ? loan.remainingAmount : (loan.amount - (loan.paidAmount || 0));

    if (isNaN(amountNum) || amountNum <= 0) {
      showThemedAlert('Invalid Amount', 'Please enter a valid installment amount greater than zero.', [{ text: 'OK' }], 'warning');
      return;
    }

    if (amountNum > remaining) {
      showThemedAlert(
        'Amount Exceeds Remaining Balance',
        `The maximum remaining balance is ${formatAmount(remaining, true)}. You cannot pay more than what is owed.`,
        [{ text: 'OK' }],
        'warning'
      );
      return;
    }

    setRepaying(true);
    try {
      const res = await api.markAsRepaid(loan.id, {
        amount: amountNum,
        notes: repaymentNotes.trim() || undefined
      });
      setLoan(res.loan);
      setShowRepaymentModal(false);

      // Promptly queue companion transaction confirmation (Priority 1)
      if (res.loan.status === 'repaid') {
        companionQueue.notifyTransaction({
          type: 'full_repayment',
          friendName: loan.friendName,
          amount: amountNum
        });
        showThemedAlert('Loan Fully Settled', `All installments completed for "${loan.friendName}"!`, [{ text: 'OK' }], 'success');
      } else {
        companionQueue.notifyTransaction({
          type: 'partial_repayment',
          friendName: loan.friendName,
          amount: amountNum,
          remainingAmount: res.loan.remainingAmount
        });
        showThemedAlert(
          'Installment Recorded',
          `Successfully recorded payment of ${formatAmount(amountNum, true)}. Remaining balance: ${formatAmount(res.loan.remainingAmount, true)}.`,
          [{ text: 'OK' }],
          'success'
        );
      }
    } catch (err: any) {
      showThemedAlert('Installment Failed', err.message || 'Could not record installment.', [{ text: 'OK' }], 'error');
    } finally {
      setRepaying(false);
    }
  };

  // Delete loan confirmation
  const handlePromptDelete = () => {
    if (!loan) return;

    showThemedAlert(
      'Delete Loan Entry',
      `Are you sure you want to permanently delete this loan entry for "${loan.friendName}" (${formatAmount(loan.amount, true)})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteLoan(loan.id);
              navigation.goBack();
            } catch (err: any) {
              showThemedAlert('Delete Failed', err.message || 'Could not delete loan entry.', [{ text: 'OK' }], 'error');
            }
          }
        }
      ],
      'confirm'
    );
  };

  // Calculate days remaining or overdue
  const getDaysStatus = () => {
    if (!loan) return null;
    if (loan.status === 'repaid') return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [year, month, day] = loan.dueDate.split('-').map(Number);
    const dueDate = new Date(year, month - 1, day);
    dueDate.setHours(0, 0, 0, 0);

    const diffTime = dueDate.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      const overdueDays = Math.abs(diffDays);
      return {
        text: `${overdueDays} ${overdueDays === 1 ? 'day' : 'days'} overdue`,
        isOverdue: true
      };
    } else if (diffDays === 0) {
      return {
        text: 'Due today',
        isDueToday: true
      };
    } else {
      return {
        text: `${diffDays} ${diffDays === 1 ? 'day' : 'days'} remaining`,
        isDueSoon: diffDays <= 3
      };
    }
  };

  const daysInfo = getDaysStatus();

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading loan details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !loan) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <View style={styles.centerBox}>
          <Ionicons name="alert-circle-outline" size={32} color={colors.overdue} style={{ marginBottom: 8 }} />
          <Text style={[styles.errorTitle, { color: colors.text }]}>Unable to load loan</Text>
          <Text style={[styles.errorSub, { color: colors.textSecondary }]}>{error || 'Loan entry not found.'}</Text>
          <Button title="Retry" onPress={fetchLoanDetails} style={{ marginTop: 16 }} />
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 16 }}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>← Return to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isRepaid = loan.status === 'repaid';
  const paidAmount = loan.paidAmount || 0;
  const remainingAmount = loan.remainingAmount !== undefined ? loan.remainingAmount : Math.max(0, loan.amount - paidAmount);
  const paidPercentage = loan.amount > 0 ? Math.min(100, Math.round((paidAmount / loan.amount) * 100)) : 0;
  const repaymentsList = loan.repayments || [];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={[styles.backText, { color: colors.primary }]}>← Dashboard</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Loan Details</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Amount & Balance Card */}
        <WalkthroughTarget id="loan-details-card">
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.amountHeader}>
            <View>
              <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>TOTAL LOAN PRINCIPAL</Text>
              <Text style={[styles.amountText, { color: colors.text }]}>
                {formatAmount(loan.amount, true)}
              </Text>
            </View>
            <Badge status={loan.status} isOverdue={loan.isOverdue} />
          </View>

          {/* Repayment Progress (Option 2 Installment breakdown) */}
          <View style={styles.progressCardSection}>
            <View style={styles.progressHeaderRow}>
              <Text style={[styles.progressTitle, { color: colors.textSecondary }]}>REPAYMENT PROGRESS</Text>
              <Text style={[styles.progressPercentText, { color: isRepaid ? colors.repaid : colors.primary }]}>
                {isRepaid ? '100% Settled' : `${paidPercentage}% Repaid`}
              </Text>
            </View>

            <View style={[styles.progressBarTrack, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${paidPercentage}%`,
                    backgroundColor: isRepaid ? colors.repaid : colors.primary
                  }
                ]}
              />
            </View>

            <View style={styles.progressStatsRow}>
              <View>
                <Text style={[styles.statSmallLabel, { color: colors.textSecondary }]}>Collected</Text>
                <Text style={[styles.statSmallValue, { color: colors.repaid }]}>
                  {formatAmount(paidAmount, true)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.statSmallLabel, { color: colors.textSecondary }]}>Remaining</Text>
                <Text style={[styles.statSmallValue, { color: isRepaid ? colors.textSecondary : colors.overdue }]}>
                  {formatAmount(remainingAmount, true)}
                </Text>
              </View>
            </View>
          </View>

          {daysInfo && (
            <View
              style={[
                styles.daysBanner,
                {
                  backgroundColor: daysInfo.isOverdue
                    ? colors.overdueLight
                    : daysInfo.isDueToday
                    ? colors.pendingLight
                    : colors.cardSecondary,
                  borderColor: daysInfo.isOverdue
                    ? colors.overdue
                    : daysInfo.isDueToday
                    ? colors.pending
                    : colors.border,
                  borderWidth: 1
                }
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Ionicons
                  name="time-outline"
                  size={14}
                  color={
                    daysInfo.isOverdue
                      ? colors.overdue
                      : daysInfo.isDueToday
                      ? colors.pendingDark
                      : colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.daysBannerText,
                    {
                      color: daysInfo.isOverdue
                        ? colors.overdue
                        : daysInfo.isDueToday
                        ? colors.pendingDark
                        : colors.textSecondary
                    }
                  ]}
                >
                  {daysInfo.text}
                </Text>
              </View>
            </View>
          )}
        </View>
      </WalkthroughTarget>

        {/* Detailed Information Grid */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>BORROWER INFORMATION</Text>

          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Friend's Name</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>{loan.friendName}</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Repayment Due Date</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>{formatDate(loan.dueDate)}</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Date Created</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>{formatDate(loan.createdAt)}</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Current Status</Text>
            <Text
              style={[
                styles.infoValue,
                {
                  color: isRepaid ? colors.repaid : loan.isOverdue ? colors.overdue : colors.pending,
                  fontWeight: '700'
                }
              ]}
            >
              {isRepaid ? 'Settled (Repaid)' : paidAmount > 0 ? `In Installments (${paidPercentage}%)` : loan.isOverdue ? 'Overdue' : 'Pending'}
            </Text>
          </View>

          {isRepaid && loan.repaidAt && (
            <>
              <View style={[styles.divider, { backgroundColor: colors.divider }]} />
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Final Settlement Date</Text>
                <Text style={[styles.infoValue, { color: colors.repaid }]}>{formatDate(loan.repaidAt)}</Text>
              </View>
            </>
          )}

          {Boolean(loan.description) && (
            <>
              <View style={[styles.divider, { backgroundColor: colors.divider }]} />
              <View style={styles.descriptionBox}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary, marginBottom: 4 }]}>
                  Notes / Description
                </Text>
                <Text style={[styles.descriptionText, { color: colors.text }]}>
                  {loan.description}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Installment Repayments History */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
          <View style={styles.historyHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginBottom: 0 }]}>
              INSTALLMENT PAYMENT LOG
            </Text>
            <Text style={[styles.historyCountText, { color: colors.primary }]}>
              {repaymentsList.length} {repaymentsList.length === 1 ? 'entry' : 'entries'}
            </Text>
          </View>

          {repaymentsList.length > 0 ? (
            repaymentsList.map((item, idx) => (
              <View key={`rep-${item.id || idx}`}>
                {idx > 0 && <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
                <View style={styles.repaymentHistoryItem}>
                  <View style={styles.repaymentItemLeft}>
                    <View style={[styles.repaymentIconWrap, { backgroundColor: colors.primaryLight }]}>
                      <Ionicons name="checkmark" size={13} color={colors.primary} />
                    </View>
                    <View>
                      <Text style={[styles.repaymentAmount, { color: colors.text }]}>
                        +{formatAmount(item.amount, true)}
                      </Text>
                      <Text style={[styles.repaymentNotes, { color: colors.textSecondary }]}>
                        {item.notes || 'Installment payment'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.repaymentDate, { color: colors.textSecondary }]}>
                    {formatDate(item.createdAt)}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyRepaymentsBox}>
              <Ionicons name="card-outline" size={26} color={colors.textSecondary} style={{ marginBottom: 6 }} />
              <Text style={[styles.emptyRepaymentsTitle, { color: colors.text }]}>No installments logged yet</Text>
              <Text style={[styles.emptyRepaymentsSub, { color: colors.textSecondary }]}>
                {isRepaid ? 'Fully settled in single settlement.' : 'Record partial or full repayments anytime.'}
              </Text>
            </View>
          )}
        </View>

        {/* Receipt Attachment Section */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>RECEIPT & ATTACHMENTS</Text>

          {receiptUrl ? (
            <View style={styles.receiptContainer}>
              <TouchableOpacity
                onPress={() => setShowReceiptModal(true)}
                activeOpacity={0.8}
                style={[styles.receiptImageWrapper, { borderColor: colors.border }]}
              >
                <Image
                  source={{ uri: receiptUrl }}
                  style={styles.receiptThumb}
                  resizeMode="cover"
                />
                <View style={styles.viewBadgeOverlay}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="scan-outline" size={12} color="#FFFFFF" />
                    <Text style={styles.viewBadgeText}>Tap to View Full Screen</Text>
                  </View>
                </View>
              </TouchableOpacity>
              <Text style={[styles.receiptHint, { color: colors.textSecondary }]}>
                Attached proof of loan or transaction receipt
              </Text>
            </View>
          ) : (
            <View style={[styles.noReceiptBox, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
              <Ionicons name="document-text-outline" size={28} color={colors.textSecondary} style={{ marginBottom: 6 }} />
              <Text style={[styles.noReceiptTitle, { color: colors.text }]}>No receipt attached</Text>
              <Text style={[styles.noReceiptSubtitle, { color: colors.textSecondary }]}>
                You can attach a bill or payment proof by editing this entry.
              </Text>
            </View>
          )}
        </View>

        {/* Action Buttons Section */}
        <View style={styles.actionsSection}>
          {/* Repayment Trigger Button (Full or Installments) */}
          <WalkthroughTarget id="record-payment-section">
            {!isRepaid ? (
              <Button
                title={`Record Repayment (${formatAmount(remainingAmount)})`}
                onPress={handleOpenRepayModal}
                loading={repaying}
                disabled={repaying}
                style={styles.repayButton}
              />
            ) : (
              <View style={[styles.fixedSecondaryButton, { backgroundColor: colors.cardSecondary, borderColor: colors.border, marginBottom: 8 }]}>
                <Text style={{ textAlign: 'center', color: colors.repaid, fontWeight: '700' }}>✓ Loan Fully Settled</Text>
              </View>
            )}
          </WalkthroughTarget>

          {/* Edit Loan Entry */}
          <TouchableOpacity
            onPress={() => setShowEditModal(true)}
            style={[styles.fixedSecondaryButton, { backgroundColor: colors.card, borderColor: colors.border }]}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Ionicons name="pencil-outline" size={16} color={colors.primary} />
              <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                Edit Loan Entry & Attachments
              </Text>
            </View>
          </TouchableOpacity>

          {/* Delete Loan Entry */}
          <TouchableOpacity
            onPress={handlePromptDelete}
            style={[
              styles.fixedSecondaryButton,
              {
                backgroundColor: colors.overdueLight,
                borderColor: colors.overdue
              }
            ]}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Ionicons name="trash-outline" size={16} color={colors.overdue} />
              <Text style={[styles.secondaryBtnText, { color: colors.overdue }]}>
                Delete Loan Entry
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Repayment Modal: 2 Options (Option 1: Full Payment, Option 2: Installments) */}
      <Modal
        visible={showRepaymentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRepaymentModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}
        >
          <View style={[styles.repaymentModalContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Modal Header */}
            <View style={[styles.repaymentModalHeader, { borderBottomColor: colors.border }]}>
              <View>
                <Text style={[styles.repaymentModalTitle, { color: colors.text }]}>Record Repayment</Text>
                <Text style={[styles.repaymentModalSub, { color: colors.textSecondary }]}>
                  {loan.friendName} • Total Owed: {formatAmount(remainingAmount)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowRepaymentModal(false)}
                style={[styles.closeIconBtn, { backgroundColor: colors.cardSecondary }]}
              >
                <Text style={[styles.closeIconText, { color: colors.textSecondary }]}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* 2 Option Selector Tabs */}
            <View style={[styles.tabSelectorRow, { backgroundColor: colors.cardSecondary }]}>
              <TouchableOpacity
                style={[
                  styles.tabOptionBtn,
                  repaymentTab === 'full' && [styles.tabOptionBtnActive, { backgroundColor: colors.card }]
                ]}
                onPress={() => setRepaymentTab('full')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.tabOptionText,
                    { color: repaymentTab === 'full' ? colors.primary : colors.textSecondary },
                    repaymentTab === 'full' && { fontWeight: '800' }
                  ]}
                >
                  Option 1: Pay Full
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.tabOptionBtn,
                  repaymentTab === 'installment' && [styles.tabOptionBtnActive, { backgroundColor: colors.card }]
                ]}
                onPress={() => setRepaymentTab('installment')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.tabOptionText,
                    { color: repaymentTab === 'installment' ? colors.primary : colors.textSecondary },
                    repaymentTab === 'installment' && { fontWeight: '800' }
                  ]}
                >
                  Option 2: Installments
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
              {repaymentTab === 'full' ? (
                /* OPTION 1: FULL REPAYMENT */
                <View style={styles.optionBox}>
                  <View style={[styles.fullPaySummaryBox, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                    <Text style={[styles.fullPayLabel, { color: colors.primaryText }]}>REMAINING BALANCE PAYOFF</Text>
                    <Text style={[styles.fullPayAmount, { color: colors.primary }]}>
                      {formatAmount(remainingAmount, true)}
                    </Text>
                    <Text style={[styles.fullPayDesc, { color: colors.primaryText }]}>
                      Settles the entire loan in full. Status will update to Settled (Repaid).
                    </Text>
                  </View>

                  <Input
                    label="Payment Notes / Reference (Optional)"
                    placeholder="e.g. Paid in full via UPI, cash, etc."
                    value={repaymentNotes}
                    onChangeText={setRepaymentNotes}
                    maxLength={100}
                  />

                  <Button
                    title={`Confirm Full Settlement (${formatAmount(remainingAmount)})`}
                    onPress={handleConfirmFullRepayment}
                    loading={repaying}
                    disabled={repaying}
                    style={{ marginTop: 12 }}
                  />
                </View>
              ) : (
                /* OPTION 2: INSTALLMENT REPAYMENT */
                <View style={styles.optionBox}>
                  <View style={styles.installmentHeaderRow}>
                    <Text style={[styles.installmentFieldLabel, { color: colors.textSecondary }]}>
                      Installment Amount ({currency.code})
                    </Text>
                    <TouchableOpacity
                      onPress={() => setShowCalculator(true)}
                      style={[styles.miniCalcBtn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                      activeOpacity={0.7}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="calculator-outline" size={13} color={colors.primary} />
                        <Text style={[styles.miniCalcBtnText, { color: colors.primary }]}>Calculator</Text>
                      </View>
                    </TouchableOpacity>
                  </View>

                  <Input
                    prefix={`${currency.symbol} `}
                    placeholder={String(Math.round(remainingAmount / 2))}
                    keyboardType="decimal-pad"
                    value={installmentAmount}
                    onChangeText={setInstallmentAmount}
                  />

                  {/* Quick percentage chips */}
                  <View style={styles.quickChipsRow}>
                    <TouchableOpacity
                      style={[styles.quickChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                      onPress={() => setInstallmentAmount(String(Math.round(remainingAmount * 0.25)))}
                    >
                      <Text style={[styles.quickChipText, { color: colors.text }]}>25%</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.quickChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                      onPress={() => setInstallmentAmount(String(Math.round(remainingAmount * 0.5)))}
                    >
                      <Text style={[styles.quickChipText, { color: colors.text }]}>50%</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.quickChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                      onPress={() => setInstallmentAmount(String(Math.round(remainingAmount * 0.75)))}
                    >
                      <Text style={[styles.quickChipText, { color: colors.text }]}>75%</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.quickChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                      onPress={() => setInstallmentAmount(String(remainingAmount))}
                    >
                      <Text style={[styles.quickChipText, { color: colors.primary, fontWeight: '700' }]}>All</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Live preview banner */}
                  <View style={[styles.livePreviewCard, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
                    <View style={styles.livePreviewRow}>
                      <Text style={[styles.livePreviewLabel, { color: colors.textSecondary }]}>Already Paid:</Text>
                      <Text style={[styles.livePreviewVal, { color: colors.repaid }]}>{formatAmount(paidAmount)}</Text>
                    </View>
                    <View style={styles.livePreviewRow}>
                      <Text style={[styles.livePreviewLabel, { color: colors.textSecondary }]}>This Installment:</Text>
                      <Text style={[styles.livePreviewVal, { color: colors.primary }]}>
                        {formatAmount(parseFloat(installmentAmount) || 0)}
                      </Text>
                    </View>
                    <View style={[styles.divider, { backgroundColor: colors.divider, marginVertical: 6 }]} />
                    <View style={styles.livePreviewRow}>
                      <Text style={[styles.livePreviewLabel, { color: colors.text, fontWeight: '700' }]}>Remaining After:</Text>
                      <Text style={[styles.livePreviewVal, { color: colors.overdue, fontWeight: '800' }]}>
                        {formatAmount(Math.max(0, remainingAmount - (parseFloat(installmentAmount) || 0)))}
                      </Text>
                    </View>
                  </View>

                  <Input
                    label="Payment Note / Description (Optional)"
                    placeholder="e.g. Part 1 payment via bank transfer"
                    value={repaymentNotes}
                    onChangeText={setRepaymentNotes}
                    maxLength={100}
                  />

                  <Button
                    title={`Confirm Installment (${formatAmount(parseFloat(installmentAmount) || 0)})`}
                    onPress={handleConfirmInstallmentRepayment}
                    loading={repaying}
                    disabled={repaying}
                    style={{ marginTop: 12 }}
                  />
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit Loan Modal */}
      <EditLoanModal
        visible={showEditModal}
        loan={loan}
        onClose={() => setShowEditModal(false)}
        onSuccess={(updated) => {
          setLoan(updated);
          if (updated.receiptPath) {
            api.getReceiptUrlAsync(updated.id).then(setReceiptUrl);
          } else {
            setReceiptUrl(null);
          }
        }}
        onDelete={() => {
          setShowEditModal(false);
          handlePromptDelete();
        }}
      />

      {/* Receipt Modal */}
      {showReceiptModal && (
        <ReceiptModal
          visible={showReceiptModal}
          receiptUrl={receiptUrl}
          friendName={loan.friendName}
          onClose={() => setShowReceiptModal(false)}
        />
      )}

      {/* Calculator Modal for Repayments */}
      <CalculatorModal
        visible={showCalculator}
        onClose={() => setShowCalculator(false)}
        initialValue={parseFloat(installmentAmount) || remainingAmount}
        onSelectAmount={(val) => setInstallmentAmount(String(val))}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600'
  },
  errorIcon: {
    fontSize: 40,
    marginBottom: 8
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4
  },
  errorSub: {
    fontSize: 13,
    textAlign: 'center'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1
  },
  backButton: {
    paddingVertical: 6,
    paddingRight: 10
  },
  backText: {
    fontSize: 15,
    fontWeight: '700'
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800'
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40
  },
  card: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2
  },
  amountHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start'
  },
  amountLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 4
  },
  amountText: {
    fontSize: 30,
    fontWeight: '800'
  },
  progressCardSection: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(150, 150, 150, 0.2)'
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  progressTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6
  },
  progressPercentText: {
    fontSize: 12,
    fontWeight: '800'
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4
  },
  progressStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  statSmallLabel: {
    fontSize: 11,
    fontWeight: '600'
  },
  statSmallValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2
  },
  daysBanner: {
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10
  },
  daysBannerText: {
    fontSize: 13,
    fontWeight: '700'
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 14
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500'
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600'
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4
  },
  descriptionBox: {
    paddingVertical: 8
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 20
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  historyCountText: {
    fontSize: 12,
    fontWeight: '700'
  },
  repaymentHistoryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10
  },
  repaymentItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },
  repaymentIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  repaymentIcon: {
    fontSize: 13,
    fontWeight: '800'
  },
  repaymentAmount: {
    fontSize: 15,
    fontWeight: '800'
  },
  repaymentNotes: {
    fontSize: 12,
    marginTop: 2
  },
  repaymentDate: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 10
  },
  emptyRepaymentsBox: {
    alignItems: 'center',
    paddingVertical: 16
  },
  emptyRepaymentsIcon: {
    fontSize: 28,
    marginBottom: 6
  },
  emptyRepaymentsTitle: {
    fontSize: 14,
    fontWeight: '700'
  },
  emptyRepaymentsSub: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 2
  },
  receiptContainer: {
    marginTop: 4
  },
  receiptImageWrapper: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    height: 160,
    position: 'relative'
  },
  receiptThumb: {
    width: '100%',
    height: '100%'
  },
  viewBadgeOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingVertical: 8,
    alignItems: 'center'
  },
  viewBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700'
  },
  receiptHint: {
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center'
  },
  noReceiptBox: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1
  },
  noReceiptIcon: {
    fontSize: 32,
    marginBottom: 6
  },
  noReceiptTitle: {
    fontSize: 14,
    fontWeight: '700'
  },
  noReceiptSubtitle: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4
  },
  actionsSection: {
    marginTop: 24,
    gap: 12
  },
  repayButton: {
    marginBottom: 2
  },
  fixedSecondaryButton: {
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '700'
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  repaymentModalContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '90%',
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24
  },
  repaymentModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    marginBottom: 14
  },
  repaymentModalTitle: {
    fontSize: 19,
    fontWeight: '800'
  },
  repaymentModalSub: {
    fontSize: 12,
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
  tabSelectorRow: {
    flexDirection: 'row',
    borderRadius: 9999,
    padding: 4,
    marginBottom: 16
  },
  tabOptionBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 9999
  },
  tabOptionBtnActive: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  tabOptionText: {
    fontSize: 13,
    fontWeight: '700'
  },
  optionBox: {
    paddingTop: 4
  },
  fullPaySummaryBox: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    marginBottom: 16
  },
  fullPayLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6
  },
  fullPayAmount: {
    fontSize: 32,
    fontWeight: '800',
    marginVertical: 4
  },
  fullPayDesc: {
    fontSize: 12,
    textAlign: 'center'
  },
  installmentHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  installmentFieldLabel: {
    fontSize: 13,
    fontWeight: '600'
  },
  miniCalcBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1
  },
  miniCalcBtnText: {
    fontSize: 11,
    fontWeight: '700'
  },
  quickChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14
  },
  quickChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center'
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700'
  },
  livePreviewCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14
  },
  livePreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 2
  },
  livePreviewLabel: {
    fontSize: 12
  },
  livePreviewVal: {
    fontSize: 13,
    fontWeight: '700'
  }
});
