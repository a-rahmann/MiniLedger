import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { LoanCard } from '../components/LoanCard';
import { EmptyState } from '../components/EmptyState';
import { PeopleDirectoryModal } from '../components/PeopleDirectoryModal';
import { api } from '../services/api';
import { Loan, RootStackParamList, SortOption } from '../types';
import { WalkthroughTarget } from '../components/WalkthroughTarget';

type NavProp = NativeStackNavigationProp<RootStackParamList>;
type FilterTab = 'all' | 'pending' | 'overdue' | 'repaid';

const SORT_LABELS: Record<SortOption, string> = {
  newest: 'Newest First',
  oldest: 'Oldest First',
  dueDateAsc: 'Due: Earliest First',
  dueDateDesc: 'Due: Latest First',
  amountDesc: 'Amount: High to Low',
  amountAsc: 'Amount: Low to High'
};

export const HistoryScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { colors, isDark } = useTheme();
  const { formatAmount } = useCurrency();

  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter & Sort states
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showSortModal, setShowSortModal] = useState(false);

  // People directory modal state
  const [showPeopleDirectory, setShowPeopleDirectory] = useState(false);

  const fetchLoans = useCallback(async () => {
    try {
      setError(null);
      const res = await api.getLoans();
      setLoans(res.loans || res.items || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load transaction history.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchLoans();
  }, [fetchLoans]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchLoans();
  };

  // Filter & Sort logic
  const processedLoans = useMemo(() => {
    let result = [...loans];

    // Status filter
    if (activeTab === 'pending') {
      result = result.filter((l) => l.status === 'pending' && !l.isOverdue);
    } else if (activeTab === 'overdue') {
      result = result.filter((l) => l.status === 'pending' && l.isOverdue);
    } else if (activeTab === 'repaid') {
      result = result.filter((l) => l.status === 'repaid');
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (l) =>
          l.friendName.toLowerCase().includes(q) ||
          (l.description && l.description.toLowerCase().includes(q))
      );
    }

    // Sorting
    result.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'dueDateAsc':
          return a.dueDate.localeCompare(b.dueDate);
        case 'dueDateDesc':
          return b.dueDate.localeCompare(a.dueDate);
        case 'amountDesc':
          return b.amount - a.amount;
        case 'amountAsc':
          return a.amount - b.amount;
        default:
          return 0;
      }
    });

    return result;
  }, [loans, activeTab, searchQuery, sortBy]);

  const counts = useMemo(() => {
    return {
      all: loans.length,
      pending: loans.filter((l) => l.status === 'pending' && !l.isOverdue).length,
      overdue: loans.filter((l) => l.status === 'pending' && l.isOverdue).length,
      repaid: loans.filter((l) => l.status === 'repaid').length
    };
  }, [loans]);

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Top Header Row with Title & People Directory Icon */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.screenTitle, { color: colors.text }]}>
            Transaction History
          </Text>
          <Text style={[styles.screenSubtitle, { color: colors.textSecondary }]}>
            {loans.length} total transaction{loans.length === 1 ? '' : 's'} recorded
          </Text>
        </View>

        {/* Small People Icon in History Header */}
        <WalkthroughTarget id="history-people-button">
          <TouchableOpacity
            style={[
              styles.peopleIconButton,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border
              }
            ]}
            onPress={() => setShowPeopleDirectory(true)}
            activeOpacity={0.7}
            accessibilityLabel="Open People Directory"
          >
            <Ionicons name="people" size={20} color={colors.primary} />
            <Text style={[styles.peopleIconText, { color: colors.primary }]}>People</Text>
          </TouchableOpacity>
        </WalkthroughTarget>
      </View>

      {/* Shorter Search Input Bar */}
      <View style={styles.searchSection}>
        <WalkthroughTarget
          id="history-search-bar"
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.card,
              borderColor: colors.border
            }
          ]}
        >
          <Ionicons name="search" size={15} color={colors.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search by friend or note..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={15} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </WalkthroughTarget>
      </View>

      {/* Compact Filter Tabs & Sort Button Row */}
      <View style={styles.filterRow}>
        <View style={styles.filterTabs}>
          {(['all', 'pending', 'overdue', 'repaid'] as FilterTab[]).map((tab) => {
            const isSelected = activeTab === tab;
            let label = 'All';
            let activeColor = colors.primary;
            let activeBg = colors.primaryLight;

            if (tab === 'pending') {
              label = 'Pending';
              activeColor = colors.pending;
              activeBg = colors.pendingLight;
            } else if (tab === 'overdue') {
              label = 'Overdue';
              activeColor = colors.overdue;
              activeBg = colors.overdueLight;
            } else if (tab === 'repaid') {
              label = 'Repaid';
              activeColor = colors.repaid;
              activeBg = colors.repaidLight;
            }

            return (
              <TouchableOpacity
                key={tab}
                style={[
                  styles.filterTabChip,
                  {
                    backgroundColor: isSelected ? activeBg : colors.surfaceElevated,
                    borderColor: isSelected ? activeColor : colors.border
                  }
                ]}
                onPress={() => setActiveTab(tab)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterTabLabel,
                    {
                      color: isSelected ? activeColor : colors.textSecondary,
                      fontWeight: isSelected ? '700' : '500'
                    }
                  ]}
                >
                  {label} ({counts[tab]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Compact Sort Modal Trigger */}
        <TouchableOpacity
          style={[
            styles.sortBtn,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border
            }
          ]}
          onPress={() => setShowSortModal(true)}
          activeOpacity={0.7}
          accessibilityLabel="Sort options"
        >
          <Ionicons name="swap-vertical" size={15} color={colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <FlatList
        data={processedLoans}
        keyExtractor={(item) => item.id.toString()}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        renderItem={({ item }) => (
          <LoanCard
            loan={item}
            onPress={() => navigation.navigate('LoanDetails', { loanId: item.id })}
          />
        )}
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              title={
                searchQuery
                  ? 'No matching transactions'
                  : activeTab !== 'all'
                  ? `No ${activeTab} transactions`
                  : 'No transactions yet'
              }
              description={
                searchQuery
                  ? `No transactions found matching "${searchQuery}".`
                  : activeTab !== 'all'
                  ? `You have no ${activeTab} loans recorded.`
                  : 'Tap the + button below to log your first loan!'
              }
              actionTitle={activeTab === 'all' && !searchQuery ? 'Add New Loan' : undefined}
              onAction={
                activeTab === 'all' && !searchQuery
                  ? () => navigation.navigate('AddLoan')
                  : undefined
              }
            />
          ) : undefined
        }
      />

      {/* Sort Options Modal */}
      <Modal
        visible={showSortModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSortModal(false)}
      >
        <TouchableOpacity
          style={[styles.sortModalOverlay, { backgroundColor: colors.overlay }]}
          activeOpacity={1}
          onPress={() => setShowSortModal(false)}
        >
          <View style={[styles.sortModalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sortModalTitle, { color: colors.text }]}>Sort Transactions</Text>
            {(Object.keys(SORT_LABELS) as SortOption[]).map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[
                  styles.sortOptionRow,
                  sortBy === opt && { backgroundColor: colors.primaryLight }
                ]}
                onPress={() => {
                  setSortBy(opt);
                  setShowSortModal(false);
                }}
              >
                <Text
                  style={[
                    styles.sortOptionText,
                    {
                      color: sortBy === opt ? colors.primary : colors.text,
                      fontWeight: sortBy === opt ? '700' : '500'
                    }
                  ]}
                >
                  {SORT_LABELS[opt]}
                </Text>
                {sortBy === opt && (
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* People Directory Modal */}
      <PeopleDirectoryModal
        visible={showPeopleDirectory}
        loans={loans}
        onClose={() => setShowPeopleDirectory(false)}
        onSelectLoan={(loanId) => navigation.navigate('LoanDetails', { loanId })}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 110 // Clearance for floating pill navigation bar
  },
  headerContainer: {
    paddingTop: 12,
    paddingBottom: 12
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5
  },
  screenSubtitle: {
    fontSize: 13,
    marginTop: 2
  },
  peopleIconButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6
  },
  peopleIconText: {
    fontSize: 13,
    fontWeight: '700'
  },
  searchSection: {
    marginBottom: 12
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 36
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    marginLeft: 6,
    paddingVertical: 0
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  filterTabs: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    overflow: 'hidden'
  },
  filterTabChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1
  },
  filterTabLabel: {
    fontSize: 11
  },
  sortBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sortModalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24
  },
  sortModalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16
  },
  sortModalTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
    paddingHorizontal: 8
  },
  sortOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12
  },
  sortOptionText: {
    fontSize: 14
  }
});
