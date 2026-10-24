import { useState, useCallback } from 'react';
import { showThemedAlert } from '../context/AlertContext';

export interface UseCalculatorReturn {
  display: string;
  equation: string;
  hasEvaluated: boolean;
  handleDigit: (digit: string) => void;
  handleOperator: (op: string) => void;
  handleEquals: () => void;
  handleClear: () => void;
  handleBackspace: () => void;
  handleToggleSign: () => void;
  handlePercentage: () => void;
  setDisplay: React.Dispatch<React.SetStateAction<string>>;
  setEquation: React.Dispatch<React.SetStateAction<string>>;
  setHasEvaluated: React.Dispatch<React.SetStateAction<boolean>>;
  resetWithValue: (value?: number) => void;
}

/**
 * Custom hook encapsulating calculator arithmetic and keypad state.
 * Shared between the full CalculatorScreen tab and the quick CalculatorModal dialog.
 */
export function useCalculator(initialValue?: number): UseCalculatorReturn {
  const [display, setDisplay] = useState<string>(
    initialValue && initialValue > 0 ? String(initialValue) : '0'
  );
  const [equation, setEquation] = useState<string>('');
  const [hasEvaluated, setHasEvaluated] = useState<boolean>(false);

  const resetWithValue = useCallback((value?: number) => {
    setDisplay(value && value > 0 ? String(value) : '0');
    setEquation('');
    setHasEvaluated(false);
  }, []);

  const handleDigit = useCallback((digit: string) => {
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
  }, [display, hasEvaluated]);

  const handleOperator = useCallback((op: string) => {
    const currentNum = parseFloat(display);
    if (isNaN(currentNum)) return;

    setEquation(`${currentNum} ${op}`);
    setDisplay('0');
    setHasEvaluated(false);
  }, [display]);

  const handleEquals = useCallback(() => {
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

    // Round to maximum 2 decimals for currency calculations
    const cleanRes = parseFloat(res.toFixed(2));
    setEquation(`${left} ${op} ${right} =`);
    setDisplay(String(cleanRes));
    setHasEvaluated(true);
  }, [equation, display]);

  const handleClear = useCallback(() => {
    setDisplay('0');
    setEquation('');
    setHasEvaluated(false);
  }, []);

  const handleBackspace = useCallback(() => {
    if (hasEvaluated) {
      handleClear();
      return;
    }
    if (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) {
      setDisplay('0');
    } else {
      setDisplay((prev) => prev.slice(0, -1));
    }
  }, [display, hasEvaluated, handleClear]);

  const handleToggleSign = useCallback(() => {
    const val = parseFloat(display);
    if (isNaN(val) || val === 0) return;
    setDisplay(String(-val));
  }, [display]);

  const handlePercentage = useCallback(() => {
    const val = parseFloat(display);
    if (isNaN(val)) return;
    const res = parseFloat((val / 100).toFixed(4));
    setDisplay(String(res));
  }, [display]);

  return {
    display,
    equation,
    hasEvaluated,
    handleDigit,
    handleOperator,
    handleEquals,
    handleClear,
    handleBackspace,
    handleToggleSign,
    handlePercentage,
    setDisplay,
    setEquation,
    setHasEvaluated,
    resetWithValue
  };
}
