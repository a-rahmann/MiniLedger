import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Image,
  Platform,
  useWindowDimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { ErrorBanner } from '../components/ErrorBanner';
import { ProfileModal } from '../components/ProfileModal';
import { MascotMessageCard } from '../components/MascotMessageCard';
import { useAuth } from '../context/AuthContext';
import { useWalkthrough } from '../context/WalkthroughContext';
import { WalkthroughTarget } from '../components/WalkthroughTarget';
import { api } from '../services/api';
import { FinancialSummary, Loan } from '../types';

interface DashboardScreenProps {
  navigation?: any;
  onNavigateToTab?: (tab: 'dashboard' | 'insights' | 'calculator' | 'history') => void;
}

interface PaymentAlertItem {
  id: number;
  friendName: string;
  remainingAmount: number;
  isOverdue: boolean;
  diffDays: number;
  dueLabel: string;
}

interface RecentActivityItem {
  id: string;
  loanId: number;
  friendName: string;
  type: 'lent' | 'received';
  amount: number;
  date: Date;
  dateFormatted: string;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ navigation, onNavigateToTab }) => {
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const { formatAmount } = useCurrency();
  const insets = useSafeAreaInsets();
  const { setAppData, setIsProfileModalOpen } = useWalkthrough();

  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const [summaryData, loansData] = await Promise.all([
        api.getSummary(),
        api.getLoans()
      ]);
      const loadedLoans = loansData.loans || loansData.items || [];
      setSummary(summaryData);
      setLoans(loadedLoans);
      setAppData(loadedLoans, summaryData);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [setAppData]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Refresh data when navigating back to Dashboard
  useEffect(() => {
    if (navigation?.addListener) {
      const unsubscribe = navigation.addListener('focus', () => {
        fetchData();
      });
      return unsubscribe;
    }
  }, [navigation, fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // Derive Payment Alerts from active/pending loans (excluding fully repaid)
  const paymentAlerts = useMemo<PaymentAlertItem[]>(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return loans
      .filter((l) => l.status === 'pending')
      .map((l) => {
        const remaining = l.remainingAmount ?? (l.amount - (l.paidAmount || 0));
        const [y, m, d] = l.dueDate.split('-').map(Number);
        const dueDateObj = new Date(y, m - 1, d);
        const diffTime = dueDateObj.getTime() - today.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
        const isOverdue = l.isOverdue || diffDays < 0;

        let dueLabel = '';
        if (isOverdue) {
          const daysOverdue = Math.abs(diffDays);
          dueLabel = daysOverdue === 0 ? 'Overdue today' : daysOverdue === 1 ? '1d overdue' : `${daysOverdue}d overdue`;
        } else if (diffDays === 0) {
          dueLabel = 'Due today';
        } else if (diffDays === 1) {
          dueLabel = 'Due tomorrow';
        } else if (diffDays <= 7) {
          dueLabel = `Due in ${diffDays}d`;
        } else {
          const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          dueLabel = `Due ${months[m - 1]} ${d}`;
        }

        return {
          id: l.id,
          friendName: l.friendName,
          remainingAmount: remaining,
          isOverdue,
          diffDays,
          dueLabel
        };
      })
      .filter((item) => item.remainingAmount > 0)
      .sort((a, b) => {
        // Prioritize overdue payments first
        if (a.isOverdue && !b.isOverdue) return -1;
        if (!a.isOverdue && b.isOverdue) return 1;
        if (a.isOverdue && b.isOverdue) {
          return a.diffDays - b.diffDays;
        }
        return a.diffDays - b.diffDays;
      });
  }, [loans]);

  // Derive Recent Activity from loans and repayments
  const recentActivities = useMemo<RecentActivityItem[]>(() => {
    const formatActivityDate = (d: Date): string => {
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffHours < 1) return 'Just now';
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[d.getMonth()]} ${d.getDate()}`;
    };

    const list: RecentActivityItem[] = [];

    loans.forEach((loan) => {
      // 1. Money Lent (Loan creation)
      const loanDate = new Date(loan.createdAt);
      if (!isNaN(loanDate.getTime())) {
        list.push({
          id: `loan-${loan.id}`,
          loanId: loan.id,
          friendName: loan.friendName,
          type: 'lent',
          amount: loan.amount,
          date: loanDate,
          dateFormatted: formatActivityDate(loanDate)
        });
      }

      // 2. Money Received (Repayments)
      if (loan.repayments && loan.repayments.length > 0) {
        loan.repayments.forEach((rep) => {
          const repDate = new Date(rep.createdAt);
          if (!isNaN(repDate.getTime())) {
            list.push({
              id: `rep-${rep.id}`,
              loanId: loan.id,
              friendName: loan.friendName,
              type: 'received',
              amount: rep.amount,
              date: repDate,
              dateFormatted: formatActivityDate(repDate)
            });
          }
        });
      } else if (loan.status === 'repaid' && loan.repaidAt) {
        const repDate = new Date(loan.repaidAt);
        if (!isNaN(repDate.getTime())) {
          list.push({
            id: `loan-rep-${loan.id}`,
            loanId: loan.id,
            friendName: loan.friendName,
            type: 'received',
            amount: loan.paidAmount > 0 ? loan.paidAmount : loan.amount,
            date: repDate,
            dateFormatted: formatActivityDate(repDate)
          });
        }
      }
    });

    return list.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 15);
  }, [loans]);

  // User avatar initials
  const userInitials = user?.name
    ? user.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('')
    : user?.phoneNumber
    ? user.phoneNumber.slice(-2)
    : 'ML';

  const outstanding = summary?.outstandingBalance ?? 0;
  const totalLent = summary?.totalLent ?? 0;
  const totalReceived = summary?.totalRepaid ?? 0;
  const hasOverdueAlerts = paymentAlerts.some((a) => a.isOverdue);

  // Exact clearance for floating bottom navigation bar
  const bottomClearance = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 10) + 72;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {/* Non-scrollable main home container */}
      <View style={[styles.screenContainer, { paddingBottom: bottomClearance }]}>
        {/* Upper Section: Top Bar + Enlarged Mascot Companion */}
        <View style={styles.topSection}>
          <View style={styles.topBar}>
            <WalkthroughTarget id="dashboard-brand-header" style={styles.brandCol}>
              <Text style={[styles.brandTitle, { color: colors.textSecondary }]}>MiniLedger</Text>
              <Text style={[styles.brandSubtitle, { color: colors.text }]}>
                {user?.name ? `Hello, ${user.name}` : 'Personal Finance'}
              </Text>
            </WalkthroughTarget>

            <WalkthroughTarget id="dashboard-profile-btn">
              <TouchableOpacity
                style={[styles.profileButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => setIsProfileModalOpen(true)}
                activeOpacity={0.8}
                accessibilityLabel="Open Profile and Settings"
              >
                {user?.profilePhoto ? (
                  <Image
                    source={{ uri: api.getProfilePhotoUrl(user.profilePhoto)! }}
                    style={styles.profileAvatarImage}
                  />
                ) : (
                  <View style={[styles.profileAvatarFallback, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.profileAvatarText, { color: colors.activeTabText }]}>{userInitials}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </WalkthroughTarget>
          </View>

          {/* 2. Character & Dynamic Thought Bubble (Adjusted downward into empty space) */}
          <View style={styles.mascotArea}>
            <MascotMessageCard
              summary={summary}
              loans={loans}
              userName={user?.name}
            />
          </View>
        </View>

        {/* Lower Section: The Three Blocks shifted down to cover bottom space */}
        <View style={styles.bottomBlocksContainer}>
          {/* 3. Block 1: Outstanding Balance Section */}
          <WalkthroughTarget
            id="dashboard-outstanding-card"
            style={[
              styles.heroCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                shadowColor: colors.shadowColor
              }
            ]}
          >
            <Text style={[styles.heroLabel, { color: colors.textSecondary }]}>
              OUTSTANDING BALANCE
            </Text>

            <Text style={[styles.heroAmount, { color: colors.text }]}>
              {formatAmount(outstanding, true)}
            </Text>

            {/* Secondary Figures: Total Lent & Total Received */}
            <View style={[styles.secondaryMetricsRow, { borderTopColor: colors.border }]}>
              <View style={styles.secondaryMetricItem}>
                <Text style={[styles.secondaryMetricLabel, { color: colors.textSecondary }]}>
                  Total Lent
                </Text>
                <Text style={[styles.secondaryMetricValue, { color: colors.text }]}>
                  {formatAmount(totalLent, true)}
                </Text>
              </View>

              <View style={[styles.secondaryMetricDivider, { backgroundColor: colors.border }]} />

              <View style={styles.secondaryMetricItem}>
                <Text style={[styles.secondaryMetricLabel, { color: colors.textSecondary }]}>
                  Total Received
                </Text>
                <Text style={[styles.secondaryMetricValue, { color: colors.repaid }]}>
                  {formatAmount(totalReceived, true)}
                </Text>
              </View>
            </View>

            {/* Actions: Add Loan & Calculator */}
            <View style={styles.heroActionsRow}>
              <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
                onPress={() => navigation?.navigate('AddLoan')}
                activeOpacity={0.85}
              >
                <Ionicons name="add" size={16} color={colors.activeTabText} style={{ marginRight: 4 }} />
                <Text style={[styles.primaryActionText, { color: colors.activeTabText }]}>
                  New Loan
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.secondaryActionBtn,
                  {
                    backgroundColor: colors.cardSecondary,
                    borderColor: colors.border
                  }
                ]}
                onPress={() => {
                  if (onNavigateToTab) {
                    onNavigateToTab('calculator');
                  } else if (navigation?.navigate) {
                    navigation.navigate('Main', { initialTab: 'calculator' });
                  }
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="calculator-outline" size={14} color={colors.text} style={{ marginRight: 4 }} />
                <Text style={[styles.secondaryActionText, { color: colors.text }]}>
                  Calculator
                </Text>
              </TouchableOpacity>
            </View>
          </WalkthroughTarget>

        {error && (
          <ErrorBanner
            message={error}
            onRetry={fetchData}
            onDismiss={() => setError(null)}
          />
        )}

        {/* 
          4. Two Lower Panels: Equal in width, equal in height (flex: 1),
          with independent scrolling inside each panel
        */}
        <View style={styles.halfAndHalfRow}>
          {/* Left Panel — Payment Alerts */}
          <WalkthroughTarget
            id="dashboard-payment-alerts-panel"
            style={[
              styles.halfSectionCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                shadowColor: colors.shadowColor
              }
            ]}
          >
            {/* Fixed Header */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderLeft}>
                <Ionicons
                  name={hasOverdueAlerts ? 'alert-circle' : 'notifications-outline'}
                  size={13}
                  color={hasOverdueAlerts ? colors.overdue : colors.primary}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Payment Alerts</Text>
              </View>

              {paymentAlerts.length > 0 && (
                <View
                  style={[
                    styles.countBadge,
                    {
                      backgroundColor: hasOverdueAlerts
                        ? isDark
                          ? 'rgba(239, 68, 68, 0.2)'
                          : colors.overdueLight
                        : isDark
                        ? 'rgba(62, 146, 204, 0.2)'
                        : colors.primaryLight
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.countBadgeText,
                      { color: hasOverdueAlerts ? colors.overdue : colors.primary }
                    ]}
                  >
                    {paymentAlerts.length}
                  </Text>
                </View>
              )}
            </View>

            {/* Independent Scrollable List inside panel */}
            {paymentAlerts.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="checkmark-circle-outline" size={24} color={colors.repaid} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>All caught up!</Text>
                <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                  No pending repayments
                </Text>
              </View>
            ) : (
              <ScrollView
                style={styles.innerListScroll}
                contentContainerStyle={styles.innerListContent}
                nestedScrollEnabled={true}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor={colors.primary}
                    colors={[colors.primary]}
                  />
                }
              >
                {paymentAlerts.map((item, index) => {
                  const isItemOverdue = item.isOverdue;
                  return (
                    <TouchableOpacity
                      key={`alert-${item.id}-${index}`}
                      style={[
                        styles.itemRow,
                        {
                          backgroundColor: colors.cardSecondary,
                          borderColor: isItemOverdue
                            ? isDark
                              ? 'rgba(239, 68, 68, 0.35)'
                              : colors.overdueLight
                            : colors.border
                        }
                      ]}
                      onPress={() => navigation?.navigate('LoanDetails', { loanId: item.id })}
                      activeOpacity={0.7}
                    >
                      <View style={styles.itemTopLine}>
                        <Text
                          style={[styles.itemName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {item.friendName}
                        </Text>
                        <Text
                          style={[
                            styles.itemAmount,
                            { color: isItemOverdue ? colors.overdue : colors.text }
                          ]}
                        >
                          {formatAmount(item.remainingAmount, true)}
                        </Text>
                      </View>

                      <View style={styles.itemBottomLine}>
                        <Ionicons
                          name={isItemOverdue ? 'alert-circle' : 'time-outline'}
                          size={10}
                          color={isItemOverdue ? colors.overdue : colors.textSecondary}
                          style={{ marginRight: 3 }}
                        />
                        <Text
                          style={[
                            styles.itemSubText,
                            { color: isItemOverdue ? colors.overdue : colors.textSecondary }
                          ]}
                          numberOfLines={1}
                        >
                          {item.dueLabel}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </WalkthroughTarget>

          {/* Right Panel — Recent Activity */}
          <WalkthroughTarget
            id="dashboard-recent-activity-panel"
            style={[
              styles.halfSectionCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                shadowColor: colors.shadowColor
              }
            ]}
          >
            {/* Fixed Header */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderLeft}>
                <Ionicons
                  name="time-outline"
                  size={13}
                  color={colors.primary}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Activity</Text>
              </View>
            </View>

            {/* Independent Scrollable List inside panel */}
            {recentActivities.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="receipt-outline" size={24} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No activity</Text>
                <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                  Transactions appear here
                </Text>
              </View>
            ) : (
              <ScrollView
                style={styles.innerListScroll}
                contentContainerStyle={styles.innerListContent}
                nestedScrollEnabled={true}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor={colors.primary}
                    colors={[colors.primary]}
                  />
                }
              >
                {recentActivities.map((act) => {
                  const isReceived = act.type === 'received';
                  return (
                    <TouchableOpacity
                      key={act.id}
                      style={[
                        styles.itemRow,
                        {
                          backgroundColor: colors.cardSecondary,
                          borderColor: colors.border
                        }
                      ]}
                      onPress={() => navigation?.navigate('LoanDetails', { loanId: act.loanId })}
                      activeOpacity={0.7}
                    >
                      <View style={styles.itemTopLine}>
                        <Text
                          style={[styles.itemName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {act.friendName}
                        </Text>
                        <Text
                          style={[
                            styles.itemAmount,
                            { color: isReceived ? colors.repaid : colors.text }
                          ]}
                        >
                          {isReceived ? '+' : '-'}{formatAmount(act.amount, true)}
                        </Text>
                      </View>

                      <View style={styles.itemBottomLine}>
                        <Ionicons
                          name={isReceived ? 'arrow-down' : 'arrow-up'}
                          size={10}
                          color={isReceived ? colors.repaid : colors.primary}
                          style={{ marginRight: 3 }}
                        />
                        <Text
                          style={[styles.itemSubText, { color: colors.textSecondary }]}
                          numberOfLines={1}
                        >
                          {isReceived ? 'Repaid' : 'Lent'} • {act.dateFormatted}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </WalkthroughTarget>
        </View>
      </View>
    </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1
  },
  screenContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 4,
    justifyContent: 'space-between'
  },
  topSection: {
    width: '100%',
    flex: 1
  },
  mascotArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    paddingTop: 18,
    paddingBottom: 6
  },
  bottomBlocksContainer: {
    width: '100%'
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2
  },
  brandCol: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12
  },
  brandTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.3
  },
  brandSubtitle: {
    fontSize: 20.5,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 1
  },
  profileButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18
  },
  profileAvatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileAvatarText: {
    fontSize: 12,
    fontWeight: '700'
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 3
  },
  heroLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.15,
    textTransform: 'uppercase'
  },
  heroAmount: {
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginVertical: 4
  },
  secondaryMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 3,
    marginBottom: 14
  },
  secondaryMetricItem: {
    flex: 1
  },
  secondaryMetricLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.2,
    marginBottom: 2
  },
  secondaryMetricValue: {
    fontSize: 15,
    fontWeight: '700'
  },
  secondaryMetricDivider: {
    width: 1,
    height: 26,
    marginHorizontal: 12
  },
  heroActionsRow: {
    flexDirection: 'row',
    gap: 9
  },
  primaryActionBtn: {
    flex: 1,
    height: 39,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12
  },
  primaryActionText: {
    fontSize: 13.5,
    fontWeight: '700'
  },
  secondaryActionBtn: {
    flex: 1,
    height: 39,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12
  },
  secondaryActionText: {
    fontSize: 13.5,
    fontWeight: '600'
  },
  // Bounded Lower Panels: Increased by 30% (from 195px to 254px)
  halfAndHalfRow: {
    height: 254,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4
  },
  halfSectionCard: {
    flex: 1,
    height: '100%',
    borderRadius: 15,
    borderWidth: 1,
    padding: 9,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 2
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.1
  },
  countBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8
  },
  countBadgeText: {
    fontSize: 9,
    fontWeight: '700'
  },
  innerListScroll: {
    flex: 1
  },
  innerListContent: {
    paddingBottom: 2
  },
  itemRow: {
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: 5.5,
    paddingHorizontal: 7.5,
    marginBottom: 5
  },
  itemTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2
  },
  itemName: {
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
    marginRight: 4
  },
  itemAmount: {
    fontSize: 11,
    fontWeight: '700'
  },
  itemBottomLine: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  itemSubText: {
    fontSize: 9.5,
    fontWeight: '500'
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4
  },
  emptyTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center'
  },
  emptySubtitle: {
    fontSize: 9.5,
    lineHeight: 12,
    marginTop: 2,
    textAlign: 'center'
  }
});
