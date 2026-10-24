import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  useWindowDimensions
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { useWalkthrough } from '../context/WalkthroughContext';
import { api } from '../services/api';
import { WalkthroughTarget } from '../components/WalkthroughTarget';
import { MonthlySummary, Loan } from '../types';

interface InsightsScreenProps {
  navigation?: any;
  isTab?: boolean;
}

export const InsightsScreen: React.FC<InsightsScreenProps> = ({ navigation, isTab }) => {
  const { colors, isDark } = useTheme();
  const { formatAmount } = useCurrency();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const bottomClearance = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 10) + 76;

  const scrollRef = useRef<any>(null);
  const { isActive, currentStepConfig } = useWalkthrough();
  const cardLayouts = useRef<{ [key: string]: { y: number; height: number } }>({});

  // Auto-scroll to center target cards in the middle of the screen during walkthrough steps
  useEffect(() => {
    if (!isActive) return;
    const tid = currentStepConfig.targetId;
    if (!tid) return;

    if (tid === 'insights-month-chips' || tid === 'insights-header-card') {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: true });
      }, 80);
    } else if (tid === 'insights-performance-chart') {
      setTimeout(() => {
        const layout = cardLayouts.current['insights-performance-chart'];
        if (layout) {
          const targetCenter = layout.y + layout.height / 2;
          const viewportHeight = windowHeight - insets.top - bottomClearance;
          const scrollY = Math.max(0, targetCenter - viewportHeight / 2);
          scrollRef.current?.scrollTo({ y: scrollY, animated: true });
        } else {
          scrollRef.current?.scrollTo({ y: 260, animated: true });
        }
      }, 80);
    } else if (tid === 'insights-recovery-section') {
      setTimeout(() => {
        const layout = cardLayouts.current['insights-recovery-section'];
        if (layout) {
          const targetCenter = layout.y + layout.height / 2;
          const viewportHeight = windowHeight - insets.top - bottomClearance;
          const scrollY = Math.max(0, targetCenter - viewportHeight / 2);
          scrollRef.current?.scrollTo({ y: scrollY, animated: true });
        } else {
          scrollRef.current?.scrollTo({ y: 520, animated: true });
        }
      }, 80);
    }
  }, [isActive, currentStepConfig.targetId, windowHeight, insets.top, bottomClearance]);

  // Generate list of available months (last 12 months)
  const availableMonths = useMemo<{ label: string; value: string }[]>(() => {
    const list: { label: string; value: string }[] = [];
    const date = new Date();
    for (let i = 0; i < 12; i++) {
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      list.push({
        label: `${monthNames[date.getMonth()]} ${yyyy}`,
        value: `${yyyy}-${mm}`
      });
      date.setMonth(date.getMonth() - 1);
    }
    return list;
  }, []);

  const [selectedMonth, setSelectedMonth] = useState<string>(availableMonths[0]?.value || '2026-10');
  const [summary, setSummary] = useState<MonthlySummary | null>(null);
  const [allLoans, setAllLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInsightsData = useCallback(async (month: string) => {
    setLoading(true);
    setError(null);
    try {
      const [summaryData, loansRes] = await Promise.all([
        api.getMonthlySummary(month),
        api.getLoans({ limit: 100 })
      ]);
      setSummary(summaryData);
      setAllLoans(loansRes.loans || loansRes.items || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load monthly insights.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInsightsData(selectedMonth);
  }, [selectedMonth, fetchInsightsData]);

  // Selected month label
  const selectedLabel = availableMonths.find((m) => m.value === selectedMonth)?.label || selectedMonth;

  // Visual comparison ratio for Activity in Selected Month card
  const totalVolume = (summary?.totalLent || 0) + (summary?.totalRepaid || 0);
  const lentPercent = totalVolume > 0 ? Math.round(((summary?.totalLent || 0) / totalVolume) * 100) : 50;
  const repaidPercent = totalVolume > 0 ? 100 - lentPercent : 50;

  // 1. Monthly Collection Performance Chart Data (Last 6 Months up to selectedMonth)
  const { chartMonthsData, maxChartVal } = useMemo(() => {
    if (!selectedMonth) return { chartMonthsData: [], maxChartVal: 1000 };
    const [selYear, selMonth] = selectedMonth.split('-').map(Number);
    const monthsList: { key: string; label: string; lent: number; collected: number }[] = [];
    const monthShortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // 5 months centered around selectedMonth (2 before, current month in the exact middle, 2 after)
    for (let offset = -2; offset <= 2; offset++) {
      const d = new Date(selYear, selMonth - 1 + offset, 1);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const key = `${yyyy}-${mm}`;
      const label = monthShortNames[d.getMonth()];
      monthsList.push({ key, label, lent: 0, collected: 0 });
    }

    // Aggregate real values from allLoans
    allLoans.forEach((loan) => {
      // Lent in creation month
      if (loan.createdAt) {
        const createdKey = loan.createdAt.slice(0, 7);
        const match = monthsList.find((m) => m.key === createdKey);
        if (match) {
          match.lent += Number(loan.amount) || 0;
        }
      }

      // Collected in repayment month
      if (loan.repayments && loan.repayments.length > 0) {
        loan.repayments.forEach((rep) => {
          if (rep.createdAt) {
            const repKey = rep.createdAt.slice(0, 7);
            const match = monthsList.find((m) => m.key === repKey);
            if (match) {
              match.collected += Number(rep.amount) || 0;
            }
          }
        });
      } else if (loan.status === 'repaid' && loan.repaidAt) {
        const repKey = loan.repaidAt.slice(0, 7);
        const match = monthsList.find((m) => m.key === repKey);
        if (match) {
          const paid = loan.paidAmount > 0 ? loan.paidAmount : loan.amount;
          match.collected += Number(paid) || 0;
        }
      }
    });

    // Synchronize selected month directly with server summary if available
    if (summary && summary.month) {
      const currentEntry = monthsList.find((m) => m.key === summary.month);
      if (currentEntry) {
        currentEntry.lent = summary.totalLent;
        currentEntry.collected = summary.totalRepaid;
      }
    }

    let highest = 0;
    monthsList.forEach((m) => {
      if (m.lent > highest) highest = m.lent;
      if (m.collected > highest) highest = m.collected;
    });

    const maxChartVal = highest > 0 ? Math.ceil(highest * 1.15) : 1000;
    return { chartMonthsData: monthsList, maxChartVal };
  }, [selectedMonth, allLoans, summary]);

  // 2. Recovery Rate (Selected Month + All-Time)
  const {
    monthlyRecoveryPercent,
    monthlyRecoveryText,
    allTimeRecoveryPercent,
    allTimeRecoveryText,
    allTimeLent,
    allTimeCollected
  } = useMemo(() => {
    // Selected Month
    const monthLent = summary?.totalLent || 0;
    const monthRepaid = summary?.totalRepaid || 0;
    let monthlyRecoveryPercent = 0;
    let monthlyRecoveryText = '0%';

    if (monthLent > 0) {
      monthlyRecoveryPercent = Math.min(100, Math.round((monthRepaid / monthLent) * 100));
      monthlyRecoveryText = `${Math.round((monthRepaid / monthLent) * 100)}%`;
    } else if (monthRepaid > 0) {
      monthlyRecoveryPercent = 100;
      monthlyRecoveryText = '100%+';
    } else {
      monthlyRecoveryPercent = 0;
      monthlyRecoveryText = '0%';
    }

    // All-Time
    let allTimeLent = 0;
    let allTimeCollected = 0;
    allLoans.forEach((loan) => {
      allTimeLent += Number(loan.amount) || 0;
      if (loan.repayments && loan.repayments.length > 0) {
        loan.repayments.forEach((r) => {
          allTimeCollected += Number(r.amount) || 0;
        });
      } else if (loan.status === 'repaid') {
        allTimeCollected += Number(loan.paidAmount > 0 ? loan.paidAmount : loan.amount) || 0;
      } else if (loan.paidAmount > 0) {
        allTimeCollected += Number(loan.paidAmount) || 0;
      }
    });

    let allTimeRecoveryPercent = 0;
    let allTimeRecoveryText = '0%';
    if (allTimeLent > 0) {
      allTimeRecoveryPercent = Math.min(100, Math.round((allTimeCollected / allTimeLent) * 100));
      allTimeRecoveryText = `${Math.round((allTimeCollected / allTimeLent) * 100)}%`;
    }

    return {
      monthlyRecoveryPercent,
      monthlyRecoveryText,
      allTimeRecoveryPercent,
      allTimeRecoveryText,
      allTimeLent,
      allTimeCollected
    };
  }, [summary, allLoans]);

  // 3. Repayment Outlook (Due in 7 days + Total Overdue + List of Actionable Loans)
  const repaymentOutlook = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sevenDaysLater = new Date(today);
    sevenDaysLater.setDate(today.getDate() + 7);
    sevenDaysLater.setHours(23, 59, 59, 999);

    let dueIn7Days = 0;
    let dueIn7DaysCount = 0;
    let overdueCount = 0;
    let overdueCalculated = 0;
    const actionableList: { loan: Loan; remaining: number; dueText: string; isOverdue: boolean }[] = [];

    allLoans.forEach((loan) => {
      if (loan.status === 'repaid') return;
      const remaining = loan.remainingAmount !== undefined
        ? loan.remainingAmount
        : Math.max(0, loan.amount - (loan.paidAmount || 0));
      if (remaining <= 0) return;

      const due = new Date(loan.dueDate + 'T00:00:00');
      if (isNaN(due.getTime())) return;

      if (due < today) {
        overdueCalculated += remaining;
        overdueCount++;
        const diffDays = Math.ceil((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
        actionableList.push({
          loan,
          remaining,
          dueText: `${diffDays}d overdue`,
          isOverdue: true
        });
      } else if (due <= sevenDaysLater) {
        dueIn7Days += remaining;
        dueIn7DaysCount++;
        const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        actionableList.push({
          loan,
          remaining,
          dueText: diffDays === 0 ? 'Due today' : `Due in ${diffDays}d`,
          isOverdue: false
        });
      }
    });

    actionableList.sort((a, b) => {
      if (a.isOverdue && !b.isOverdue) return -1;
      if (!a.isOverdue && b.isOverdue) return 1;
      return new Date(a.loan.dueDate).getTime() - new Date(b.loan.dueDate).getTime();
    });

    return {
      dueIn7Days,
      dueIn7DaysCount,
      overdueTotal: summary?.overdueAmount !== undefined ? summary.overdueAmount : overdueCalculated,
      overdueCount,
      items: actionableList.slice(0, 5)
    };
  }, [allLoans, summary]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        {!isTab && navigation?.canGoBack?.() ? (
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Text style={[styles.backText, { color: colors.primary }]}>← Dashboard</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 24 }} />
        )}
        <Text style={[styles.headerTitle, { color: colors.text }]}>Monthly Insights</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomClearance }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Month Selector Horizontal Scroll */}
        <WalkthroughTarget id="insights-month-chips" style={{ paddingVertical: 4, paddingHorizontal: 6, borderRadius: 14 }}>
          <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>SELECT MONTH</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.monthScroll}
          >
            {availableMonths.map((m) => {
              const isSelected = m.value === selectedMonth;
              return (
                <TouchableOpacity
                  key={m.value}
                  onPress={() => setSelectedMonth(m.value)}
                  style={[
                    styles.monthChip,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.card,
                      borderColor: isSelected ? colors.primary : colors.border
                    }
                  ]}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.monthChipText,
                      { color: isSelected ? colors.activeTabText : colors.text }
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </WalkthroughTarget>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Calculating financial insights...</Text>
          </View>
        ) : error ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.overdue} />
              <Text style={[styles.errorTitle, { color: colors.overdue, marginBottom: 0 }]}>{error}</Text>
            </View>
            <TouchableOpacity onPress={() => fetchInsightsData(selectedMonth)} style={styles.retryBtn}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Tap to retry</Text>
            </TouchableOpacity>
          </View>
        ) : summary ? (
          <>
            {/* 1. Monthly Activity Overview */}
            <WalkthroughTarget
              id="insights-header-card"
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}
              onLayout={(e) => {
                cardLayouts.current['insights-header-card'] = e.nativeEvent.layout;
              }}
            >
              <Text style={[styles.cardTag, { color: colors.primary }]}>ACTIVITY IN {selectedLabel.toUpperCase()}</Text>

              <View style={styles.metricsRow}>
                {/* Total Lent */}
                <View style={styles.metricBox}>
                  <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Newly Lent</Text>
                  <Text style={[styles.metricValue, { color: colors.text }]}>
                    {formatAmount(summary.totalLent, true)}
                  </Text>
                  <Text style={[styles.metricCount, { color: colors.textSecondary }]}>
                    {summary.loansCreatedCount} {summary.loansCreatedCount === 1 ? 'loan' : 'loans'}
                  </Text>
                </View>

                <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

                {/* Total Repaid */}
                <View style={styles.metricBox}>
                  <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Collected</Text>
                  <Text style={[styles.metricValue, { color: colors.repaid }]}>
                    {formatAmount(summary.totalRepaid, true)}
                  </Text>
                  <Text style={[styles.metricCount, { color: colors.textSecondary }]}>
                    {summary.loansRepaidCount > 0
                      ? `${summary.loansRepaidCount} settled`
                      : summary.totalRepaid > 0
                      ? `${summary.paymentsCount || 1} ${(summary.paymentsCount || 1) === 1 ? 'payment' : 'payments'}`
                      : '0 settled'}
                  </Text>
                </View>
              </View>

              {/* Comparison Visual Meter */}
              <View style={styles.meterContainer}>
                <View style={styles.meterLabels}>
                  <Text style={[styles.meterLegend, { color: colors.textSecondary }]}>
                    Lent: {lentPercent}%
                  </Text>
                  <Text style={[styles.meterLegend, { color: colors.repaid }]}>
                    Collected: {repaidPercent}%
                  </Text>
                </View>
                <View style={[styles.meterBar, { backgroundColor: colors.border }]}>
                  <View style={[styles.meterFillLent, { width: `${lentPercent}%`, backgroundColor: colors.primary }]} />
                  <View style={[styles.meterFillRepaid, { width: `${repaidPercent}%`, backgroundColor: colors.repaid }]} />
                </View>
              </View>
            </WalkthroughTarget>

            {/* 2. Current Account Balances */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 14 }]}>
              <Text style={[styles.cardTag, { color: colors.textSecondary }]}>CURRENT OVERALL BALANCES</Text>
              <Text style={[styles.footnote, { color: colors.textSecondary }]}>
                Live totals as of today, across all active loan records:
              </Text>

              <View style={styles.infoGrid}>
                <View style={[styles.balanceCard, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
                  <Text style={[styles.balanceTitle, { color: colors.textSecondary }]}>Total Outstanding</Text>
                  <Text style={[styles.balanceAmount, { color: colors.text }]}>
                    {formatAmount(summary.outstandingBalance, true)}
                  </Text>
                </View>

                <View style={[styles.balanceCard, { backgroundColor: colors.overdueLight, borderColor: colors.overdue }]}>
                  <Text style={[styles.balanceTitle, { color: colors.overdueDark }]}>Total Overdue</Text>
                  <Text style={[styles.balanceAmount, { color: colors.overdue }]}>
                    {formatAmount(summary.overdueAmount, true)}
                  </Text>
                </View>
              </View>
            </View>

            {/* 3. Monthly Collection Performance Chart */}
            <WalkthroughTarget
              id="insights-performance-chart"
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 14 }]}
              onLayout={(e) => {
                cardLayouts.current['insights-performance-chart'] = e.nativeEvent.layout;
              }}
            >
              <View style={styles.cardHeaderFlex}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.cardHeaderTag, { color: colors.primary }]}>
                    COLLECTION PERFORMANCE
                  </Text>
                  <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
                    Recent monthly lending vs collection
                  </Text>
                </View>
                {/* Legend */}
                <View style={styles.chartLegendRow}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
                    <Text style={[styles.legendText, { color: colors.textSecondary }]}>Lent</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colors.repaid }]} />
                    <Text style={[styles.legendText, { color: colors.repaid }]}>Collected</Text>
                  </View>
                </View>
              </View>

              {/* Bar Chart Area */}
              <View style={styles.chartContainer}>
                {/* Horizontal scale indicators */}
                <View style={[styles.chartGridLine, { top: '0%', borderColor: colors.border }]} />
                <View style={[styles.chartGridLine, { top: '50%', borderColor: colors.border }]} />
                <View style={[styles.chartGridLine, { top: '100%', borderColor: colors.border }]} />

                {/* Bars per Month */}
                <View style={styles.chartBarsRow}>
                  {chartMonthsData.map((m) => {
                    const isCurrent = m.key === selectedMonth;
                    const lentHeightPercent = maxChartVal > 0 ? Math.min(100, Math.round((m.lent / maxChartVal) * 100)) : 0;
                    const collectedHeightPercent = maxChartVal > 0 ? Math.min(100, Math.round((m.collected / maxChartVal) * 100)) : 0;

                    return (
                      <TouchableOpacity
                        key={m.key}
                        style={styles.monthBarColumn}
                        onPress={() => setSelectedMonth(m.key)}
                        activeOpacity={0.75}
                      >
                        <View style={styles.barGroup}>
                          {/* Lent Bar */}
                          <View
                            style={[
                              styles.chartBar,
                              {
                                height: `${Math.max(lentHeightPercent > 0 ? 6 : 3, lentHeightPercent)}%`,
                                backgroundColor: colors.primary,
                                opacity: isCurrent ? 1 : 0.7
                              }
                            ]}
                          />
                          {/* Collected Bar */}
                          <View
                            style={[
                              styles.chartBar,
                              {
                                height: `${Math.max(collectedHeightPercent > 0 ? 6 : 3, collectedHeightPercent)}%`,
                                backgroundColor: colors.repaid,
                                opacity: isCurrent ? 1 : 0.7
                              }
                            ]}
                          />
                        </View>
                        {/* Month Label */}
                        <View style={[styles.monthLabelWrapper, isCurrent && { backgroundColor: colors.primaryLight, borderRadius: 6 }]}>
                          <Text
                            style={[
                              styles.chartMonthLabel,
                              {
                                color: isCurrent ? colors.primary : colors.textSecondary,
                                fontWeight: isCurrent ? '800' : '600'
                              }
                            ]}
                          >
                            {m.label}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Value scale note */}
              <View style={styles.chartFootnoteRow}>
                <Text style={[styles.chartFootnoteText, { color: colors.textSecondary }]}>
                  Max: {formatAmount(maxChartVal)} • Tap any month to view details
                </Text>
              </View>
            </WalkthroughTarget>

            {/* 4. Recovery Rate Section */}
            <WalkthroughTarget
              id="insights-recovery-section"
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 14 }]}
              onLayout={(e) => {
                cardLayouts.current['insights-recovery-section'] = e.nativeEvent.layout;
              }}
            >
              <View style={styles.cardHeaderFlex}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardHeaderTag, { color: colors.primary }]}>
                    RECOVERY RATE
                  </Text>
                  <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
                    Percentage of issued money that has been collected
                  </Text>
                </View>
              </View>

              <View style={styles.recoveryMetricsRow}>
                {/* Selected Month Rate */}
                <View style={[styles.recoveryBox, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
                  <View style={styles.recoveryBoxHeader}>
                    <Text style={[styles.recoveryPeriodLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                      {selectedLabel.split(' ')[0]} {selectedLabel.split(' ')[1]}
                    </Text>
                    <Ionicons name="calendar-outline" size={13} color={colors.primary} />
                  </View>
                  <Text style={[styles.recoveryPercentText, { color: colors.text }]}>
                    {monthlyRecoveryText}
                  </Text>
                  <View style={[styles.recoveryProgressBarBg, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.recoveryProgressBarFill,
                        {
                          width: `${Math.min(100, monthlyRecoveryPercent)}%`,
                          backgroundColor: colors.repaid
                        }
                      ]}
                    />
                  </View>
                  <Text style={[styles.recoverySubDetail, { color: colors.textSecondary }]} numberOfLines={1}>
                    {formatAmount(summary.totalRepaid)} of {formatAmount(summary.totalLent)}
                  </Text>
                </View>

                {/* All-Time Rate */}
                <View style={[styles.recoveryBox, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
                  <View style={styles.recoveryBoxHeader}>
                    <Text style={[styles.recoveryPeriodLabel, { color: colors.textSecondary }]}>
                      All-Time Overall
                    </Text>
                    <Ionicons name="pie-chart-outline" size={13} color={colors.secondaryAccent} />
                  </View>
                  <Text style={[styles.recoveryPercentText, { color: colors.text }]}>
                    {allTimeRecoveryText}
                  </Text>
                  <View style={[styles.recoveryProgressBarBg, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.recoveryProgressBarFill,
                        {
                          width: `${Math.min(100, allTimeRecoveryPercent)}%`,
                          backgroundColor: colors.primary
                        }
                      ]}
                    />
                  </View>
                  <Text style={[styles.recoverySubDetail, { color: colors.textSecondary }]} numberOfLines={1}>
                    {formatAmount(allTimeCollected)} of {formatAmount(allTimeLent)}
                  </Text>
                </View>
              </View>
            </WalkthroughTarget>

            {/* 5. Repayment Outlook Section */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 14 }]}>
              <View style={styles.cardHeaderFlex}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardHeaderTag, { color: colors.primary }]}>
                    REPAYMENT OUTLOOK
                  </Text>
                  <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
                    Upcoming schedule & overdue amounts across loans
                  </Text>
                </View>
              </View>

              <View style={styles.outlookGrid}>
                {/* Due in 7 Days */}
                <View style={[styles.balanceCard, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.outlookIconWrap, { backgroundColor: colors.primaryLight }]}>
                      <Ionicons name="time-outline" size={18} color={colors.primary} />
                    </View>
                    <View>
                      <Text style={[styles.balanceTitle, { color: colors.textSecondary }]}>Due in 7 Days</Text>
                      <Text style={[styles.outlookCountText, { color: colors.textSecondary }]}>
                        {repaymentOutlook.dueIn7DaysCount} {repaymentOutlook.dueIn7DaysCount === 1 ? 'payment' : 'payments'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.balanceAmount, { color: colors.text }]}>
                    {formatAmount(repaymentOutlook.dueIn7Days, true)}
                  </Text>
                </View>

                {/* Total Overdue */}
                <View style={[styles.balanceCard, { backgroundColor: colors.overdueLight, borderColor: colors.overdue }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.outlookIconWrap, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                      <Ionicons name="alert-circle-outline" size={18} color={colors.overdue} />
                    </View>
                    <View>
                      <Text style={[styles.balanceTitle, { color: colors.overdueDark }]}>Total Overdue</Text>
                      <Text style={[styles.outlookCountText, { color: colors.overdueDark }]}>
                        {repaymentOutlook.overdueCount} {repaymentOutlook.overdueCount === 1 ? 'payment' : 'payments'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.balanceAmount, { color: colors.overdue }]}>
                    {formatAmount(repaymentOutlook.overdueTotal, true)}
                  </Text>
                </View>
              </View>

              {/* Actionable Loan Items */}
              {repaymentOutlook.items.length > 0 ? (
                <View style={styles.outlookList}>
                  <Text style={[styles.outlookListHeader, { color: colors.textSecondary }]}>
                    ACTIONABLE REPAYMENTS
                  </Text>
                  {repaymentOutlook.items.map((item) => (
                    <TouchableOpacity
                      key={`outlook-${item.loan.id}`}
                      style={[
                        styles.outlookItemRow,
                        {
                          backgroundColor: item.isOverdue ? colors.overdueLight : colors.cardSecondary,
                          borderColor: item.isOverdue ? colors.overdue : colors.border
                        }
                      ]}
                      onPress={() => navigation?.navigate('LoanDetails', { loanId: item.loan.id })}
                      activeOpacity={0.75}
                    >
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={[styles.outlookItemName, { color: colors.text }]}>
                          {item.loan.friendName}
                        </Text>
                        <Text
                          style={[
                            styles.outlookItemStatus,
                            { color: item.isOverdue ? colors.overdue : colors.primary }
                          ]}
                        >
                          {item.dueText}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text
                          style={[
                            styles.outlookItemAmount,
                            { color: item.isOverdue ? colors.overdue : colors.text }
                          ]}
                        >
                          {formatAmount(item.remaining, true)}
                        </Text>
                        <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View style={[styles.emptyOutlookBox, { backgroundColor: colors.cardSecondary }]}>
                  <Ionicons name="checkmark-circle-outline" size={20} color={colors.repaid} />
                  <Text style={[styles.emptyOutlookText, { color: colors.textSecondary }]}>
                    All caught up! No loans due in the next 7 days.
                  </Text>
                </View>
              )}
            </View>
        </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1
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
    padding: 16
  },
  sectionSubtitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10
  },
  monthScroll: {
    gap: 8,
    paddingBottom: 4
  },
  monthChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9999,
    borderWidth: 1
  },
  monthChipText: {
    fontSize: 13,
    fontWeight: '700'
  },
  loadingBox: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center'
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600'
  },
  card: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2
  },
  cardHeaderFlex: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14
  },
  cardTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 14
  },
  cardHeaderTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  metricBox: {
    flex: 1,
    alignItems: 'center'
  },
  metricDivider: {
    width: 1,
    height: 50,
    marginHorizontal: 12
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 2
  },
  metricCount: {
    fontSize: 12
  },
  meterContainer: {
    marginTop: 18
  },
  meterLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  meterLegend: {
    fontSize: 12,
    fontWeight: '700'
  },
  meterBar: {
    height: 10,
    borderRadius: 5,
    flexDirection: 'row',
    overflow: 'hidden'
  },
  meterFillLent: {
    height: '100%'
  },
  meterFillRepaid: {
    height: '100%'
  },
  footnote: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 12
  },
  infoGrid: {
    gap: 10
  },
  balanceCard: {
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  balanceTitle: {
    fontSize: 13.5,
    fontWeight: '600'
  },
  balanceAmount: {
    fontSize: 17,
    fontWeight: '800'
  },
  // Chart Styles
  chartLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  legendText: {
    fontSize: 11.5,
    fontWeight: '700'
  },
  chartContainer: {
    height: 120,
    position: 'relative',
    marginTop: 4,
    marginBottom: 8
  },
  chartGridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    opacity: 0.4
  },
  chartBarsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: '100%',
    paddingHorizontal: 8
  },
  monthBarColumn: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    flex: 1,
    height: '100%'
  },
  barGroup: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 90,
    marginBottom: 6
  },
  chartBar: {
    width: 14,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4
  },
  monthLabelWrapper: {
    paddingHorizontal: 4,
    paddingVertical: 2
  },
  chartMonthLabel: {
    fontSize: 10.5
  },
  chartFootnoteRow: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 150, 150, 0.15)',
    paddingTop: 8,
    marginTop: 4
  },
  chartFootnoteText: {
    fontSize: 11,
    fontWeight: '500'
  },
  // Recovery Rate Styles
  recoveryMetricsRow: {
    flexDirection: 'row',
    gap: 10
  },
  recoveryBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12
  },
  recoveryBoxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  recoveryPeriodLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    flex: 1,
    marginRight: 4
  },
  recoveryPercentText: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginVertical: 4
  },
  recoveryProgressBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginVertical: 6
  },
  recoveryProgressBarFill: {
    height: '100%',
    borderRadius: 3
  },
  recoverySubDetail: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 2
  },
  // Repayment Outlook Styles
  outlookGrid: {
    gap: 10,
    marginBottom: 10
  },
  outlookIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  outlookCountText: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1
  },
  outlookList: {
    marginTop: 6,
    gap: 7
  },
  outlookListHeader: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 2
  },
  outlookItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1
  },
  outlookItemName: {
    fontSize: 13,
    fontWeight: '700'
  },
  outlookItemStatus: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1
  },
  outlookItemAmount: {
    fontSize: 13.5,
    fontWeight: '700'
  },
  emptyOutlookBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    marginTop: 4
  },
  emptyOutlookText: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8
  },
  retryBtn: {
    paddingVertical: 6
  }
});
