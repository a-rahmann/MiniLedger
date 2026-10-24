import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { CurrencyItem } from '../types';
import { AVAILABLE_CURRENCIES, formatCurrency, getCurrencyItem } from '../utils/currency';

interface CurrencyContextType {
  currency: CurrencyItem;
  currencies: CurrencyItem[];
  setCurrency: (code: string) => Promise<void>;
  formatAmount: (amount: number, showDecimals?: boolean) => string;
}

const CURRENCY_KEY = 'miniledger_currency_code';

const CurrencyContext = createContext<CurrencyContextType>({
  currency: AVAILABLE_CURRENCIES[0],
  currencies: AVAILABLE_CURRENCIES,
  setCurrency: async () => {},
  formatAmount: (amount: number) => `₹${amount}`
});

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<CurrencyItem>(AVAILABLE_CURRENCIES[0]);

  useEffect(() => {
    const loadCurrency = async () => {
      try {
        let stored: string | null = null;
        if (Platform.OS === 'web') {
          if (typeof localStorage !== 'undefined') {
            stored = localStorage.getItem(CURRENCY_KEY);
          }
        } else {
          stored = await SecureStore.getItemAsync(CURRENCY_KEY);
        }
        if (stored) {
          const item = getCurrencyItem(stored);
          setCurrencyState(item);
        }
      } catch (err) {
        console.warn('[Currency] Failed to load stored currency:', err);
      }
    };
    loadCurrency();
  }, []);

  const setCurrency = async (code: string) => {
    const item = getCurrencyItem(code);
    setCurrencyState(item);
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(CURRENCY_KEY, item.code);
        }
      } else {
        await SecureStore.setItemAsync(CURRENCY_KEY, item.code);
      }
    } catch (err) {
      console.warn('[Currency] Failed to save currency preference:', err);
    }
  };

  const formatAmount = (amount: number, showDecimals: boolean = false): string => {
    return formatCurrency(amount, currency.code, showDecimals);
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        currencies: AVAILABLE_CURRENCIES,
        setCurrency,
        formatAmount
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => useContext(CurrencyContext);
