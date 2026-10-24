import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  Modal
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { showThemedAlert } from '../context/AlertContext';
import { RootStackParamList, Loan } from '../types';
import { api } from '../services/api';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

interface CalculatorScreenProps {
  onNavigateToTab?: (tab: 'dashboard' | 'insights' | 'calculator' | 'history') => void;
}

export const CalculatorScreen: React.FC<CalculatorScreenProps> = () => {
  const navigation = useNavigation<NavProp>();
  const { colors, isDark } = useTheme();
  const { currency, formatAmount } = useCurrency();
  const insets = useSafeAreaInsets();
  const bottomClearance = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 10) + 76;

  const [display, setDisplay] = useState<string>('0');
  const [equation, setEquation] = useState<string>('');
  const [hasEvaluated, setHasEvaluated] = useState<boolean>(false);

  // Repayment picker modal states
  const [showLoanPicker, setShowLoanPicker] = useState(false);
  const [pendingLoans, setPendingLoans] = useState<Loan[]>([]);
  const [loadingLoans, setLoadingLoans] = useState(false);

  const handleDigit = (digit: string) => {
    if (hasEvaluated) {
      setDisplay(digit);
      setEquation('');
      setHasEvaluated(false);
      return;
    }

    if (display === '0' && digit !== '.') {
      setDisplay(digit);
    } else {
      if (digit === '.' && display.includes('.')) return;
      if (display.length >= 12) return;
      setDisplay((prev) => prev + digit);
    }
  };

  const handleOperator = (op: string) => {
    const currentNum = parseFloat(display);
    if (isNaN(currentNum)) return;

    setEquation(`${currentNum} ${op}`);
    setDisplay('0');
    setHasEvaluated(false);
  };

  const handleEquals = () => {
    if (!equation) return;

    const parts = equation.trim().split(' ');
    if (parts.length < 2) return;

    const left = parseFloat(parts[0]);
    const op = parts[1];
    const right = parseFloat(display);

    if (isNaN(left) || isNaN(right)) return;

    let res = 0;
    switch (op) {
      case '+':
        res = left + right;
        break;
      case '-':
        res = left - right;
        break;
      case '×':
      case '*':
        res = left * right;
        break;
      case '÷':
      case '/':
        if (right === 0) {
          showThemedAlert('Math Error', 'Cannot divide by zero', [{ text: 'OK' }], 'warning');
          return;
        }
        res = left / right;
        break;
      default:
        return;
    }

    const cleanRes = parseFloat(res.toFixed(2));
    setEquation(`${left} ${op} ${right} =`);
    setDisplay(String(cleanRes));
    setHasEvaluated(true);
  };

  const handleClear = () => {
    setDisplay('0');
    setEquation('');
    setHasEvaluated(false);
  };

  const handleBackspace = () => {
    if (hasEvaluated) {
      handleClear();
      return;
    }
    if (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) {
      setDisplay('0');
    } else {
      setDisplay((prev) => prev.slice(0, -1));
    }
  };

  const handleToggleSign = () => {
    const val = parseFloat(display);
    if (isNaN(val) || val === 0) return;
    setDisplay(String(-val));
  };

  const handlePercentage = () => {
    const val = parseFloat(display);
    if (isNaN(val)) return;
    const res = parseFloat((val / 100).toFixed(4));
    setDisplay(String(res));
  };

  const handleSplit = (divisor: number) => {
    const val = parseFloat(display);
    if (isNaN(val) || val <= 0) return;
    const splitVal = parseFloat((val / divisor).toFixed(2));
    setEquation(`${val} ÷ ${divisor} =`);
    setDisplay(String(splitVal));
    setHasEvaluated(true);
  };

  const handleAddTip = (percent: number) => {
    const val = parseFloat(display);
    if (isNaN(val) || val <= 0) return;
    const withTip = parseFloat((val * (1 + percent / 100)).toFixed(2));
    setEquation(`${val} + ${percent}% =`);
    setDisplay(String(withTip));
    setHasEvaluated(true);
  };

  const currentAmount = parseFloat(display) || 0;

  const handleCreateLoanWithAmount = () => {
    if (currentAmount <= 0) {
      showThemedAlert('Invalid Amount', 'Please calculate or enter an amount greater than zero.', [{ text: 'OK' }], 'warning');
      return;
    }
    navigation.navigate('AddLoan', { initialAmount: currentAmount });
  };

  const handleOpenRepaymentPicker = async () => {
    if (currentAmount <= 0) {
      showThemedAlert('Invalid Amount', 'Please calculate or enter an amount greater than zero.', [{ text: 'OK' }], 'warning');
      return;
    }
    try {
      setLoadingLoans(true);
      setShowLoanPicker(true);
      const res = await api.getLoans();
      const all: Loan[] = res.loans || res.items || [];
      const pending = all.filter((l) => l.status === 'pending');
      setPendingLoans(pending);
    } catch (err) {
      console.warn('[Calculator] Failed to load pending loans:', err);
    } finally {
      setLoadingLoans(false);
    }
  };

  const handleSelectLoanForRepayment = (loanId: number) => {
    setShowLoanPicker(false);
    navigation.navigate('LoanDetails', { loanId });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomClearance }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Screen Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Calculator</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              Split bills & transfer amounts to loans or repayments
            </Text>
          </View>
        </View>

        {/* Display Card */}
        <View
          style={[
            styles.displayCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border
            }
          ]}
        >
          <View style={styles.equationRow}>
            <Text style={[styles.equationText, { color: colors.textSecondary }]}>
              {equation || ' '}
            </Text>
            <View style={[styles.currencyTag, { backgroundColor: colors.primaryLight }]}>
              <Text style={[styles.currencyTagText, { color: colors.primary }]}>
                {currency.symbol} {currency.code}
              </Text>
            </View>
          </View>

          <View style={styles.amountRow}>
            <Text style={[styles.currencyPrefix, { color: colors.textSecondary }]}>
              {currency.symbol}
            </Text>
            <Text
              style={[
                styles.amountText,
                { color: colors.text },
                display.length > 8 && { fontSize: 32 },
                display.length > 11 && { fontSize: 26 }
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {display}
            </Text>
          </View>
        </View>

        {/* Quick Split / Tip Shortcuts */}
        <View style={styles.quickActionsSection}>
          <Text style={[styles.quickSectionLabel, { color: colors.textSecondary }]}>
            Quick Split Shortcuts
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shortcutsRow}>
            <TouchableOpacity
              style={[styles.shortcutChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleSplit(2)}
              activeOpacity={0.7}
            >
              <Text style={[styles.shortcutText, { color: colors.text }]}>÷ 2 Friends</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.shortcutChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleSplit(3)}
              activeOpacity={0.7}
            >
              <Text style={[styles.shortcutText, { color: colors.text }]}>÷ 3 Friends</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.shortcutChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleSplit(4)}
              activeOpacity={0.7}
            >
              <Text style={[styles.shortcutText, { color: colors.text }]}>÷ 4 Friends</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.shortcutChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleSplit(5)}
              activeOpacity={0.7}
            >
              <Text style={[styles.shortcutText, { color: colors.text }]}>÷ 5 Friends</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.shortcutChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleAddTip(5)}
              activeOpacity={0.7}
            >
              <Text style={[styles.shortcutText, { color: colors.primary }]}>+5% Tip</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.shortcutChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleAddTip(10)}
              activeOpacity={0.7}
            >
              <Text style={[styles.shortcutText, { color: colors.primary }]}>+10% Tip</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Keypad Grid */}
        <View style={[styles.keypadCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {/* Row 1 */}
          <View style={styles.keypadRow}>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={handleClear}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextAction, { color: colors.overdue }]}>C</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={handleToggleSign}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextAction, { color: colors.text }]}>±</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={handlePercentage}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextAction, { color: colors.text }]}>%</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.primaryLight }]}
              onPress={() => handleOperator('÷')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextOp, { color: colors.primary }]}>÷</Text>
            </TouchableOpacity>
          </View>

          {/* Row 2 */}
          <View style={styles.keypadRow}>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('7')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>7</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('8')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>8</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('9')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>9</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.primaryLight }]}
              onPress={() => handleOperator('×')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextOp, { color: colors.primary }]}>×</Text>
            </TouchableOpacity>
          </View>

          {/* Row 3 */}
          <View style={styles.keypadRow}>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('4')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>4</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('5')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>5</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('6')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>6</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.primaryLight }]}
              onPress={() => handleOperator('-')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextOp, { color: colors.primary }]}>−</Text>
            </TouchableOpacity>
          </View>

          {/* Row 4 */}
          <View style={styles.keypadRow}>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('1')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>1</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('2')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>2</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('3')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>3</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.primaryLight }]}
              onPress={() => handleOperator('+')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextOp, { color: colors.primary }]}>+</Text>
            </TouchableOpacity>
          </View>

          {/* Row 5 */}
          <View style={styles.keypadRow}>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('.')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>.</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleDigit('0')}
              activeOpacity={0.7}
            >
              <Text style={[styles.keyBtnTextNum, { color: colors.text }]}>0</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={handleBackspace}
              activeOpacity={0.7}
            >
              <Ionicons name="backspace-outline" size={22} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.keyBtn, { backgroundColor: colors.primary }]}
              onPress={handleEquals}
              activeOpacity={0.8}
            >
              <Text style={[styles.keyBtnTextOp, { color: colors.activeTabText }]}>=</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Transfer Action Buttons */}
        <View style={styles.transferSection}>
          <Text style={[styles.transferHeading, { color: colors.textSecondary }]}>
            Use Calculated Amount ({formatAmount(currentAmount)})
          </Text>

          <View style={styles.transferButtonsRow}>
            {/* Create Loan Action */}
            <TouchableOpacity
              style={[styles.transferBtn, { backgroundColor: colors.primary }]}
              onPress={handleCreateLoanWithAmount}
              activeOpacity={0.85}
            >
              <Ionicons name="add-circle" size={20} color={colors.activeTabText} style={{ marginRight: 8 }} />
              <Text style={[styles.transferBtnTextLight, { color: colors.activeTabText }]}>Create Loan</Text>
            </TouchableOpacity>

            {/* Record Repayment Action */}
            <TouchableOpacity
              style={[
                styles.transferBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  borderWidth: 1
                }
              ]}
              onPress={handleOpenRepaymentPicker}
              activeOpacity={0.85}
            >
              <Ionicons name="wallet-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={[styles.transferBtnTextDark, { color: colors.text }]}>Record Repayment</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Loan Picker Modal for Repayment Transfer */}
      <Modal
        visible={showLoanPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLoanPicker(false)}
      >
        <View style={[styles.pickerOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.pickerSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.pickerHeader}>
              <View>
                <Text style={[styles.pickerTitle, { color: colors.text }]}>
                  Apply {formatAmount(currentAmount)}
                </Text>
                <Text style={[styles.pickerSubtitle, { color: colors.textSecondary }]}>
                  Choose which friend's loan to record repayment for
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowLoanPicker(false)}
                style={[styles.pickerCloseBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            {loadingLoans ? (
              <View style={styles.pickerEmpty}>
                <Text style={[styles.pickerEmptyText, { color: colors.textSecondary }]}>
                  Loading loans...
                </Text>
              </View>
            ) : pendingLoans.length === 0 ? (
              <View style={styles.pickerEmpty}>
                <Text style={[styles.pickerEmptyText, { color: colors.textSecondary }]}>
                  No active loans awaiting repayment found.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.pickerList} showsVerticalScrollIndicator={false}>
                {pendingLoans.map((loan) => (
                  <TouchableOpacity
                    key={loan.id}
                    style={[
                      styles.pickerCard,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border }
                    ]}
                    onPress={() => handleSelectLoanForRepayment(loan.id)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.pickerCardLeft}>
                      <View style={[styles.pickerAvatar, { backgroundColor: colors.primaryLight }]}>
                        <Text style={[styles.pickerAvatarText, { color: colors.primary }]}>
                          {loan.friendName.slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ marginLeft: 12 }}>
                        <Text style={[styles.pickerFriendName, { color: colors.text }]}>
                          {loan.friendName}
                        </Text>
                        <Text style={[styles.pickerLoanMeta, { color: colors.textSecondary }]}>
                          Due {loan.dueDate}
                        </Text>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.pickerRemainAmt, { color: colors.primary }]}>
                        {formatAmount(loan.remainingAmount ?? loan.amount)}
                      </Text>
                      <Text style={[styles.pickerRemainLabel, { color: colors.textSecondary }]}>
                        Remaining
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 10
  },
  header: {
    marginBottom: 12
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2
  },
  displayCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  equationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 24,
    marginBottom: 6
  },
  equationText: {
    fontSize: 14,
    fontWeight: '500'
  },
  currencyTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  currencyTagText: {
    fontSize: 11,
    fontWeight: '700'
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'flex-end'
  },
  currencyPrefix: {
    fontSize: 24,
    fontWeight: '600',
    marginRight: 6
  },
  amountText: {
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: -0.5
  },
  quickActionsSection: {
    marginBottom: 12
  },
  quickSectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6
  },
  shortcutsRow: {
    gap: 8,
    paddingRight: 16
  },
  shortcutChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1
  },
  shortcutText: {
    fontSize: 12,
    fontWeight: '700'
  },
  keypadCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 12,
    gap: 11,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 11
  },
  keyBtn: {
    flex: 1,
    height: 58,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  keyBtnTextNum: {
    fontSize: 22,
    fontWeight: '700'
  },
  keyBtnTextAction: {
    fontSize: 19,
    fontWeight: '700'
  },
  keyBtnTextOp: {
    fontSize: 24,
    fontWeight: '700'
  },
  transferSection: {
    marginTop: 'auto',
    paddingTop: 8,
    marginBottom: 4
  },
  transferHeading: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8
  },
  transferButtonsRow: {
    flexDirection: 'row',
    gap: 10
  },
  transferBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    borderRadius: 14,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2
  },
  transferBtnTextLight: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF'
  },
  transferBtnTextDark: {
    fontSize: 14,
    fontWeight: '700'
  },
  pickerOverlay: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  pickerSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    maxHeight: '75%'
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '700'
  },
  pickerSubtitle: {
    fontSize: 12,
    marginTop: 2
  },
  pickerCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pickerEmpty: {
    paddingVertical: 30,
    alignItems: 'center'
  },
  pickerEmptyText: {
    fontSize: 14
  },
  pickerList: {
    maxHeight: 300
  },
  pickerCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10
  },
  pickerCardLeft: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  pickerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pickerAvatarText: {
    fontSize: 13,
    fontWeight: '700'
  },
  pickerFriendName: {
    fontSize: 15,
    fontWeight: '700'
  },
  pickerLoanMeta: {
    fontSize: 11,
    marginTop: 2
  },
  pickerRemainAmt: {
    fontSize: 14,
    fontWeight: '800'
  },
  pickerRemainLabel: {
    fontSize: 10,
    marginTop: 1
  }
});
