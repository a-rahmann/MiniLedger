import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Modal
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors } from '../constants/colors';
import { SummaryCard } from '../components/SummaryCard';
import { LoanCard } from '../components/LoanCard';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { ReceiptModal } from '../components/ReceiptModal';
import { Button } from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { FinancialSummary, Loan, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

type FilterTab = 'all' | 'pending' | 'overdue' | 'repaid';

export const DashboardScreen: React.FC<Props> = ({ navigation }) => {
  const { user, logout } = useAuth();

  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [filteredLoans, setFilteredLoans] = useState<Loan[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [repayingId, setRepayingId] = useState<number | null>(null);

  // Selected receipt for preview modal
  const [selectedReceipt, setSelectedReceipt] = useState<{ url: string; friend: string } | null>(null);

  // Repay confirmation modal state
  const [pendingRepayLoan, setPendingRepayLoan] = useState<Loan | null>(null);

  const fetchData = useCallback(async () => {
    setError(null);
    try {
      const [summaryData, loansData] = await Promise.all([
        api.getSummary(),
        api.getLoans()
      ]);

      setSummary(summaryData);
      setLoans(loansData.loans || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Refresh data when navigating back to Dashboard (e.g. after adding a loan)
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchData();
    });
    return unsubscribe;
  }, [navigation, fetchData]);

  // Filter loans based on active tab
  useEffect(() => {
    if (activeTab === 'pending') {
      setFilteredLoans(loans.filter((l) => l.status === 'pending' && !l.isOverdue));
    } else if (activeTab === 'overdue') {
      setFilteredLoans(loans.filter((l) => l.status === 'pending' && l.isOverdue));
    } else if (activeTab === 'repaid') {
      setFilteredLoans(loans.filter((l) => l.status === 'repaid'));
    } else {
      setFilteredLoans(loans);
    }
  }, [loans, activeTab]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handlePromptRepayment = (loan: Loan) => {
    setPendingRepayLoan(loan);
  };

  const handleConfirmRepayment = async () => {
    if (!pendingRepayLoan) return;

    const loanId = pendingRepayLoan.id;
    setRepayingId(loanId);
    setPendingRepayLoan(null);

    try {
      await api.markAsRepaid(loanId);
      // Refresh dashboard data
      await fetchData();
    } catch (err: any) {
      Alert.alert('Repayment Failed', err.message || 'Could not mark loan as repaid.');
    } finally {
      setRepayingId(null);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of MiniLedger?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: () => logout()
      }
    ]);
  };

  const renderHeader = () => {
    return (
      <View style={styles.headerContainer}>
        {/* Top Bar with user & logout */}
        <View style={styles.topBar}>
          <View>
            <Text style={styles.greetingText}>Welcome back,</Text>
            <Text style={styles.userPhone}>{user?.phoneNumber || 'Member'}</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton} activeOpacity={0.7}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Financial Summary Cards */}
        <View style={styles.summarySection}>
          <View style={styles.summaryRow}>
            <SummaryCard
              title="Total Lent"
              amount={summary?.totalLent || 0}
              count={summary?.loanCount}
              countLabel="total"
              type="primary"
            />
            <View style={{ width: 12 }} />
            <SummaryCard
              title="Outstanding"
              amount={summary?.outstandingBalance || 0}
              count={summary?.pendingCount}
              countLabel="pending"
              type="neutral"
            />
          </View>

          <View style={[styles.summaryRow, { marginTop: 12 }]}>
            <SummaryCard
              title="Total Repaid"
              amount={summary?.totalRepaid || 0}
              count={summary?.repaidCount}
              countLabel="repaid"
              type="repaid"
            />
            <View style={{ width: 12 }} />
            <SummaryCard
              title="Overdue"
              amount={summary?.overdueAmount || 0}
              count={
                loans.filter((l) => l.status === 'pending' && l.isOverdue).length
              }
              countLabel="overdue"
              type="overdue"
            />
          </View>
        </View>

        {/* Add Loan Banner / Button */}
        <View style={styles.actionRow}>
          <Text style={styles.sectionTitle}>Your Loans</Text>
          <Button
            title="+ Add Loan"
            size="small"
            onPress={() => navigation.navigate('AddLoan')}
            style={styles.addLoanButton}
          />
        </View>

        {/* Filter Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'all' && styles.activeTab]}
            onPress={() => setActiveTab('all')}
          >
            <Text style={[styles.tabText, activeTab === 'all' && styles.activeTabText]}>
              All ({loans.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'pending' && styles.activeTab]}
            onPress={() => setActiveTab('pending')}
          >
            <Text style={[styles.tabText, activeTab === 'pending' && styles.activeTabText]}>
              Pending
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'overdue' && styles.activeTabOverdue]}
            onPress={() => setActiveTab('overdue')}
          >
            <Text style={[styles.tabText, activeTab === 'overdue' && styles.activeTabTextOverdue]}>
              Overdue
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'repaid' && styles.activeTab]}
            onPress={() => setActiveTab('repaid')}
          >
            <Text style={[styles.tabText, activeTab === 'repaid' && styles.activeTabText]}>
              Repaid
            </Text>
          </TouchableOpacity>
        </View>

        {error && (
          <ErrorBanner
            message={error}
            onRetry={fetchData}
            onDismiss={() => setError(null)}
          />
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <FlatList
        data={filteredLoans}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.cardWrapper}>
            <LoanCard
              loan={item}
              isRepaying={repayingId === item.id}
              onMarkRepaid={handlePromptRepayment}
              onViewReceipt={(loan) => {
                setSelectedReceipt({
                  url: api.getReceiptUrl(loan.id),
                  friend: loan.friendName
                });
              }}
            />
          </View>
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              title={
                activeTab === 'all'
                  ? 'No loans recorded yet'
                  : `No ${activeTab} loans found`
              }
              description={
                activeTab === 'all'
                  ? 'Keep track of money you lend to friends, set due dates, and monitor repayments.'
                  : `You do not have any loans categorized as ${activeTab}.`
              }
              actionTitle={activeTab === 'all' ? '+ Record First Loan' : undefined}
              onAction={activeTab === 'all' ? () => navigation.navigate('AddLoan') : undefined}
            />
          ) : null
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={styles.listContent}
      />

      {/* Confirmation Modal for Mark as Repaid */}
      <Modal
        visible={!!pendingRepayLoan}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingRepayLoan(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEmoji}>✅</Text>
            <Text style={styles.modalTitle}>Confirm Repayment</Text>
            <Text style={styles.modalMessage}>
              Has <Text style={{ fontWeight: '700' }}>{pendingRepayLoan?.friendName}</Text> fully
              repaid the amount of{' '}
              <Text style={{ fontWeight: '700', color: colors.primary }}>
                ₹{pendingRepayLoan?.amount.toFixed(2)}
              </Text>
              ?
            </Text>

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="normal"
                onPress={() => setPendingRepayLoan(null)}
                style={styles.modalCancelButton}
              />
              <Button
                title="Confirm Repaid"
                size="normal"
                onPress={handleConfirmRepayment}
                style={styles.modalConfirmButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Receipt Image Modal */}
      <ReceiptModal
        visible={!!selectedReceipt}
        receiptUrl={selectedReceipt?.url || null}
        friendName={selectedReceipt?.friend || ''}
        onClose={() => setSelectedReceipt(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background
  },
  listContent: {
    paddingBottom: 40
  },
  headerContainer: {
    paddingHorizontal: 20,
    paddingTop: 16
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20
  },
  greetingText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500'
  },
  userPhone: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3
  },
  logoutButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: colors.cardSecondary,
    borderWidth: 1,
    borderColor: colors.border
  },
  logoutText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary
  },
  summarySection: {
    marginBottom: 24
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text
  },
  addLoanButton: {
    borderRadius: 8
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.cardSecondary,
    borderRadius: 10,
    padding: 3,
    marginBottom: 16
  },
  tab: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 8
  },
  activeTab: {
    backgroundColor: colors.card,
    shadowColor: colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2
  },
  activeTabOverdue: {
    backgroundColor: colors.overdueLight
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary
  },
  activeTabText: {
    color: colors.text
  },
  activeTabTextOverdue: {
    color: colors.overdueDark
  },
  cardWrapper: {
    paddingHorizontal: 20
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    shadowColor: colors.shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5
  },
  modalEmoji: {
    fontSize: 40,
    marginBottom: 12
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8
  },
  modalMessage: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%'
  },
  modalCancelButton: {
    flex: 1,
    marginRight: 8
  },
  modalConfirmButton: {
    flex: 1,
    marginLeft: 8
  }
});
