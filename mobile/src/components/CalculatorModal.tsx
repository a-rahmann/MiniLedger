import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  Alert
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { showThemedAlert } from '../context/AlertContext';
import { Ionicons } from '@expo/vector-icons';

interface CalculatorModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectAmount?: (amount: number) => void;
  initialValue?: number;
}

export const CalculatorModal: React.FC<CalculatorModalProps> = ({
  visible,
  onClose,
  onSelectAmount,
  initialValue
}) => {
  const { colors, isDark } = useTheme();
  const { currency, formatAmount } = useCurrency();

  const [display, setDisplay] = useState<string>(
    initialValue && initialValue > 0 ? String(initialValue) : '0'
  );
  const [equation, setEquation] = useState<string>('');
  const [hasEvaluated, setHasEvaluated] = useState<boolean>(false);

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

    // Clean rounding to maximum 2 decimals for currency calculations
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
    setEquation(`${val} ÷ ${divisor} split`);
    setDisplay(String(splitVal));
    setHasEvaluated(true);
  };

  const handleApplyAmount = () => {
    const val = parseFloat(display);
    if (isNaN(val) || val <= 0) {
      showThemedAlert('Invalid Amount', 'Please calculate or enter a positive amount first.', [{ text: 'OK' }], 'warning');
      return;
    }
    if (onSelectAmount) {
      onSelectAmount(parseFloat(val.toFixed(2)));
    }
    onClose();
  };

  const currentNumericValue = parseFloat(display) || 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.titleRow}>
              <View style={{ backgroundColor: colors.primaryLight, marginRight: 10, width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="calculator-outline" size={20} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.title, { color: colors.text }]}>Ledger Calculator</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                  Split bills & calculate loan values
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.cardSecondary }]}>
              <Text style={[styles.closeBtnText, { color: colors.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Display screen */}
          <View style={[styles.displayBox, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}>
            <Text style={[styles.equationText, { color: colors.textSecondary }]} numberOfLines={1}>
              {equation || ' '}
            </Text>
            <View style={styles.resultRow}>
              <Text style={[styles.currencyPrefix, { color: colors.primary }]}>{currency.symbol}</Text>
              <Text style={[styles.displayText, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {display}
              </Text>
            </View>
          </View>

          {/* Quick Bill Split Chips */}
          <View style={styles.splitSection}>
            <Text style={[styles.splitLabel, { color: colors.textSecondary }]}>Split with friends:</Text>
            <View style={styles.splitChipsRow}>
              {[2, 3, 4, 5].map((divisor) => (
                <TouchableOpacity
                  key={divisor}
                  style={[styles.splitChip, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                  onPress={() => handleSplit(divisor)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.splitChipText, { color: colors.primary }]}>÷ {divisor} Ways</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Keypad Grid */}
          <View style={styles.keypad}>
            {/* Row 1 */}
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.btn, styles.fnBtn, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]}
                onPress={handleClear}
              >
                <Text style={[styles.btnText, { color: colors.overdue }]}>C</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.fnBtn, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]}
                onPress={handleBackspace}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>⌫</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.fnBtn, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]}
                onPress={handlePercentage}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>%</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.opBtn, { backgroundColor: colors.primary }]}
                onPress={() => handleOperator('÷')}
              >
                <Text style={[styles.btnText, styles.opText]}>÷</Text>
              </TouchableOpacity>
            </View>

            {/* Row 2 */}
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('7')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>7</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('8')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>8</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('9')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>9</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.opBtn, { backgroundColor: colors.primary }]}
                onPress={() => handleOperator('×')}
              >
                <Text style={[styles.btnText, styles.opText]}>×</Text>
              </TouchableOpacity>
            </View>

            {/* Row 3 */}
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('4')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>4</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('5')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>5</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('6')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>6</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.opBtn, { backgroundColor: colors.primary }]}
                onPress={() => handleOperator('-')}
              >
                <Text style={[styles.btnText, styles.opText]}>−</Text>
              </TouchableOpacity>
            </View>

            {/* Row 4 */}
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('1')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>1</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('2')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>2</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('3')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>3</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.opBtn, { backgroundColor: colors.primary }]}
                onPress={() => handleOperator('+')}
              >
                <Text style={[styles.btnText, styles.opText]}>+</Text>
              </TouchableOpacity>
            </View>

            {/* Row 5 */}
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={handleToggleSign}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>±</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('0')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>0</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.cardSecondary, borderColor: colors.border }]}
                onPress={() => handleDigit('.')}
              >
                <Text style={[styles.btnText, { color: colors.text }]}>.</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.equalsBtn, { backgroundColor: colors.primary }]}
                onPress={handleEquals}
              >
                <Text style={[styles.btnText, styles.opText]}>=</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Action Footer */}
          {onSelectAmount ? (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
              onPress={handleApplyAmount}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnText}>
                Use This Amount ({formatAmount(currentNumericValue)})
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnText}>Done</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  container: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    marginBottom: 14
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  calcIcon: {
    fontSize: 26,
    marginRight: 10
  },
  title: {
    fontSize: 18,
    fontWeight: '800'
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: '700'
  },
  displayBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
    alignItems: 'flex-end',
    minHeight: 84,
    justifyContent: 'center'
  },
  equationText: {
    fontSize: 14,
    marginBottom: 4,
    fontWeight: '600'
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'baseline'
  },
  currencyPrefix: {
    fontSize: 24,
    fontWeight: '800',
    marginRight: 4
  },
  displayText: {
    fontSize: 34,
    fontWeight: '800'
  },
  splitSection: {
    marginBottom: 14
  },
  splitLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6
  },
  splitChipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  splitChip: {
    flex: 1,
    marginHorizontal: 3,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center'
  },
  splitChipText: {
    fontSize: 12,
    fontWeight: '700'
  },
  keypad: {
    marginBottom: 14
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  btn: {
    flex: 1,
    height: 52,
    marginHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  fnBtn: {
    borderWidth: 0
  },
  opBtn: {
    borderWidth: 0
  },
  equalsBtn: {
    borderWidth: 0
  },
  btnText: {
    fontSize: 20,
    fontWeight: '700'
  },
  opText: {
    color: '#FFFFFF',
    fontWeight: '800'
  },
  actionBtn: {
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800'
  }
});
