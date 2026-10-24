import React, { useState, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  FlatList
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { Loan } from '../types';
import { Badge } from './Badge';

interface PeopleDirectoryModalProps {
  visible: boolean;
  loans: Loan[];
  onClose: () => void;
  onSelectLoan: (loanId: number) => void;
}

interface FriendSummary {
  name: string;
  totalLoans: number;
  totalLent: number;
  totalRepaid: number;
  outstandingBalance: number;
  activeLoansCount: number;
  hasOverdue: boolean;
  loans: Loan[];
}

export const PeopleDirectoryModal: React.FC<PeopleDirectoryModalProps> = ({
  visible,
  loans,
  onClose,
  onSelectLoan
}) => {
  const { colors, isDark } = useTheme();
  const { formatAmount } = useCurrency();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFriend, setSelectedFriend] = useState<FriendSummary | null>(null);

  // Group loans by friend name (case-insensitive name grouping)
  const friendSummaries: FriendSummary[] = useMemo(() => {
    const map = new Map<string, FriendSummary>();

    loans.forEach((loan) => {
      const trimmedName = loan.friendName.trim();
      const key = trimmedName.toLowerCase();

      if (!map.has(key)) {
        map.set(key, {
          name: trimmedName,
          totalLoans: 0,
          totalLent: 0,
          totalRepaid: 0,
          outstandingBalance: 0,
          activeLoansCount: 0,
          hasOverdue: false,
          loans: []
        });
      }

      const item = map.get(key)!;
      item.totalLoans += 1;
      item.totalLent += loan.amount;
      item.loans.push(loan);

      if (loan.status === 'repaid') {
        item.totalRepaid += loan.amount;
      } else {
        const remaining = loan.remainingAmount ?? (loan.amount - (loan.paidAmount || 0));
        item.outstandingBalance += remaining;
        item.totalRepaid += (loan.paidAmount || 0);
        item.activeLoansCount += 1;
        if (loan.isOverdue) {
          item.hasOverdue = true;
        }
      }
    });

    const list = Array.from(map.values());
    // Sort friends by outstanding balance desc, then name asc
    list.sort((a, b) => {
      if (b.outstandingBalance !== a.outstandingBalance) {
        return b.outstandingBalance - a.outstandingBalance;
      }
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [loans]);

  // Filtered friends by search query
  const filteredFriends = useMemo(() => {
    if (!searchQuery.trim()) return friendSummaries;
    const q = searchQuery.trim().toLowerCase();
    return friendSummaries.filter((f) => f.name.toLowerCase().includes(q));
  }, [friendSummaries, searchQuery]);

  // Total directory metrics
  const totals = useMemo(() => {
    let totalOutstanding = 0;
    let activeFriends = 0;
    friendSummaries.forEach((f) => {
      totalOutstanding += f.outstandingBalance;
      if (f.outstandingBalance > 0) activeFriends += 1;
    });
    return {
      friendsCount: friendSummaries.length,
      activeFriends,
      totalOutstanding
    };
  }, [friendSummaries]);

  const handleClose = () => {
    setSelectedFriend(null);
    setSearchQuery('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Top Header */}
        <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
          {selectedFriend ? (
            <TouchableOpacity
              style={[styles.headerBackButton, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => setSelectedFriend(null)}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={20} color={colors.text} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.headerIconWrap, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="people" size={22} color={colors.primary} />
            </View>
          )}

          <View style={styles.headerTitleWrap}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              {selectedFriend ? selectedFriend.name : 'People Directory'}
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {selectedFriend
                ? `${selectedFriend.totalLoans} loan${selectedFriend.totalLoans === 1 ? '' : 's'} recorded`
                : `${totals.friendsCount} friends • ${totals.activeFriends} with outstanding`}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
            onPress={handleClose}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        {!selectedFriend ? (
          /* ================= Directory List View ================= */
          <View style={styles.content}>
            {/* Search Input */}
            <View style={styles.searchSection}>
              <View
                style={[
                  styles.searchBar,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border
                  }
                ]}
              >
                <Ionicons name="search" size={18} color={colors.textSecondary} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Search friends by name..."
                  placeholderTextColor={colors.textSecondary}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoCorrect={false}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Quick Metrics Bar */}
            <View style={[styles.metricsBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.metricItem}>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Friends</Text>
                <Text style={[styles.metricValue, { color: colors.text }]}>{totals.friendsCount}</Text>
              </View>
              <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
              <View style={styles.metricItem}>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Borrowers</Text>
                <Text style={[styles.metricValue, { color: colors.pending }]}>{totals.activeFriends}</Text>
              </View>
              <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
              <View style={styles.metricItem}>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Outstanding</Text>
                <Text style={[styles.metricValue, { color: colors.primary }]}>{formatAmount(totals.totalOutstanding)}</Text>
              </View>
            </View>

            {/* Friends List */}
            {filteredFriends.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="person-outline" size={48} color={colors.textSecondary} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No Friends Found</Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  {searchQuery ? `No results for "${searchQuery}"` : 'Add loans to friends to build your directory.'}
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredFriends}
                keyExtractor={(item) => item.name}
                contentContainerStyle={styles.listContainer}
                renderItem={({ item }) => {
                  const initials = item.name.slice(0, 2).toUpperCase();
                  const isSettled = item.outstandingBalance === 0;

                  return (
                    <TouchableOpacity
                      style={[
                        styles.friendCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border
                        }
                      ]}
                      onPress={() => setSelectedFriend(item)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.friendCardLeft}>
                        <View
                          style={[
                            styles.avatarCircle,
                            {
                              backgroundColor: isSettled ? colors.surfaceElevated : colors.primaryLight
                            }
                          ]}
                        >
                          <Text
                            style={[
                              styles.avatarText,
                              { color: isSettled ? colors.textSecondary : colors.primary }
                            ]}
                          >
                            {initials}
                          </Text>
                        </View>
                        <View style={styles.friendInfoCol}>
                          <Text style={[styles.friendNameText, { color: colors.text }]} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={[styles.friendLoanCountText, { color: colors.textSecondary }]}>
                            {item.totalLoans} loan{item.totalLoans === 1 ? '' : 's'}
                            {item.activeLoansCount > 0 ? ` • ${item.activeLoansCount} active` : ' • All settled'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.friendCardRight}>
                        {isSettled ? (
                          <View style={[styles.settledPill, { backgroundColor: colors.repaidLight }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Ionicons name="checkmark-circle" size={12} color={colors.repaid} />
                              <Text style={[styles.settledPillText, { color: colors.repaid }]}>Settled</Text>
                            </View>
                          </View>
                        ) : (
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text
                              style={[
                                styles.friendAmountText,
                                { color: item.hasOverdue ? colors.overdue : colors.pending }
                              ]}
                            >
                              {formatAmount(item.outstandingBalance)}
                            </Text>
                            <Text style={[styles.friendBalLabel, { color: colors.textSecondary }]}>
                              {item.hasOverdue ? 'Overdue' : 'Outstanding'}
                            </Text>
                          </View>
                        )}
                        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} style={{ marginLeft: 8 }} />
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        ) : (
          /* ================= Individual Friend Profile View ================= */
          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.friendProfileContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Friend Top Identity Card */}
            <View
              style={[
                styles.profileHeaderCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border
                }
              ]}
            >
              <View style={[styles.bigAvatar, { backgroundColor: colors.primaryLight }]}>
                <Text style={[styles.bigAvatarText, { color: colors.primary }]}>
                  {selectedFriend.name.slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.profileFriendName, { color: colors.text }]}>
                {selectedFriend.name}
              </Text>
              <Text style={[styles.profileFriendMeta, { color: colors.textSecondary }]}>
                Member since {selectedFriend.loans[selectedFriend.loans.length - 1]?.createdAt?.slice(0, 10) || 'Recently'}
              </Text>

              {/* Financial Balance Summary */}
              <View style={[styles.friendStatBox, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <View style={styles.statCol}>
                  <Text style={[styles.statSub, { color: colors.textSecondary }]}>Total Lent</Text>
                  <Text style={[styles.statVal, { color: colors.text }]}>
                    {formatAmount(selectedFriend.totalLent)}
                  </Text>
                </View>
                <View style={[styles.statDiv, { backgroundColor: colors.border }]} />
                <View style={styles.statCol}>
                  <Text style={[styles.statSub, { color: colors.textSecondary }]}>Repaid</Text>
                  <Text style={[styles.statVal, { color: colors.repaid }]}>
                    {formatAmount(selectedFriend.totalRepaid)}
                  </Text>
                </View>
                <View style={[styles.statDiv, { backgroundColor: colors.border }]} />
                <View style={styles.statCol}>
                  <Text style={[styles.statSub, { color: colors.textSecondary }]}>Outstanding</Text>
                  <Text
                    style={[
                      styles.statVal,
                      { color: selectedFriend.outstandingBalance > 0 ? colors.pending : colors.textSecondary }
                    ]}
                  >
                    {formatAmount(selectedFriend.outstandingBalance)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Friend Loan History Section */}
            <View style={styles.historyHeadingRow}>
              <Text style={[styles.historyHeading, { color: colors.text }]}>
                Loan History ({selectedFriend.loans.length})
              </Text>
              <Text style={[styles.historySubheading, { color: colors.textSecondary }]}>
                Tap loan to view full details
              </Text>
            </View>

            <View style={styles.loanHistoryList}>
              {selectedFriend.loans.map((l) => {
                const remaining = l.remainingAmount ?? (l.amount - (l.paidAmount || 0));
                const isOverdue = l.isOverdue && l.status === 'pending';

                return (
                  <TouchableOpacity
                    key={l.id}
                    style={[
                      styles.friendLoanItem,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border
                      }
                    ]}
                    onPress={() => {
                      handleClose();
                      onSelectLoan(l.id);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.friendLoanTopRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.friendLoanAmount, { color: colors.text }]}>
                          {formatAmount(l.amount)}
                        </Text>
                        <Text style={[styles.friendLoanDate, { color: colors.textSecondary }]}>
                          Due {l.dueDate} • Created {l.createdAt.slice(0, 10)}
                        </Text>
                      </View>

                      <Badge
                        status={l.status}
                        isOverdue={isOverdue}
                      />
                    </View>

                    {l.status === 'pending' && (
                      <View style={[styles.remainingStrip, { backgroundColor: colors.surfaceElevated }]}>
                        <Text style={[styles.remainText, { color: colors.textSecondary }]}>
                          Remaining to collect:
                        </Text>
                        <Text
                          style={[
                            styles.remainAmt,
                            { color: isOverdue ? colors.overdue : colors.primary }
                          ]}
                        >
                          {formatAmount(remaining)}
                        </Text>
                      </View>
                    )}

                    {l.description ? (
                      <Text style={[styles.loanDescText, { color: colors.textSecondary }]} numberOfLines={1}>
                        "{l.description}"
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1
  },
  headerBackButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  headerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  headerTitleWrap: {
    flex: 1
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700'
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center'
  },
  content: {
    flex: 1
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8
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
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginVertical: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1
  },
  metricItem: {
    flex: 1,
    alignItems: 'center'
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2
  },
  metricDivider: {
    width: 1,
    height: 24
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    paddingTop: 4
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10
  },
  friendCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700'
  },
  friendInfoCol: {
    flex: 1
  },
  friendNameText: {
    fontSize: 16,
    fontWeight: '700'
  },
  friendLoanCountText: {
    fontSize: 12,
    marginTop: 2
  },
  friendCardRight: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  settledPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12
  },
  settledPillText: {
    fontSize: 12,
    fontWeight: '700'
  },
  friendAmountText: {
    fontSize: 15,
    fontWeight: '800'
  },
  friendBalLabel: {
    fontSize: 10,
    marginTop: 1
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6
  },
  friendProfileContent: {
    padding: 16,
    paddingBottom: 60
  },
  profileHeaderCard: {
    alignItems: 'center',
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 20
  },
  bigAvatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10
  },
  bigAvatarText: {
    fontSize: 24,
    fontWeight: '800'
  },
  profileFriendName: {
    fontSize: 22,
    fontWeight: '800'
  },
  profileFriendMeta: {
    fontSize: 13,
    marginTop: 3
  },
  friendStatBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    width: '100%',
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginTop: 16
  },
  statCol: {
    flex: 1,
    alignItems: 'center'
  },
  statSub: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase'
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 3
  },
  statDiv: {
    width: 1,
    height: 28
  },
  historyHeadingRow: {
    marginBottom: 12
  },
  historyHeading: {
    fontSize: 17,
    fontWeight: '700'
  },
  historySubheading: {
    fontSize: 12,
    marginTop: 2
  },
  loanHistoryList: {
    gap: 10
  },
  friendLoanItem: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1
  },
  friendLoanTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  friendLoanAmount: {
    fontSize: 16,
    fontWeight: '700'
  },
  friendLoanDate: {
    fontSize: 12,
    marginTop: 2
  },
  remainingStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 10
  },
  remainText: {
    fontSize: 12
  },
  remainAmt: {
    fontSize: 13,
    fontWeight: '700'
  },
  loanDescText: {
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 8
  }
});
