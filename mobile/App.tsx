import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { CurrencyProvider } from './src/context/CurrencyContext';
import { AlertProvider } from './src/context/AlertContext';
import { RootNavigator } from './src/navigation/RootNavigator';

import { WalkthroughProvider } from './src/context/WalkthroughContext';
import { WalkthroughWelcomeModal } from './src/components/WalkthroughWelcomeModal';
import { WalkthroughOverlay } from './src/components/WalkthroughOverlay';

const AppContent: React.FC = () => {
  const { isDark } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <RootNavigator />
      <WalkthroughWelcomeModal />
      <WalkthroughOverlay />
    </>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AlertProvider>
          <CurrencyProvider>
            <AuthProvider>
              <WalkthroughProvider>
                <AppContent />
              </WalkthroughProvider>
            </AuthProvider>
          </CurrencyProvider>
        </AlertProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

