import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../context/ThemeContext';
import { RootStackParamList } from '../types';
import { FloatingBottomNav, NavTabKey } from '../components/FloatingBottomNav';
import { AddActionSheet } from '../components/AddActionSheet';
import { ProfileModal } from '../components/ProfileModal';
import { DashboardScreen } from './DashboardScreen';
import { InsightsScreen } from './InsightsScreen';
import { CalculatorScreen } from './CalculatorScreen';
import { HistoryScreen } from './HistoryScreen';

import { useWalkthrough } from '../context/WalkthroughContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Main'>;

export const MainScreen: React.FC<Props> = ({ route, navigation }) => {
  const { colors } = useTheme();
  const { setTabSwitchHandler, isProfileModalOpen, setIsProfileModalOpen, summary } = useWalkthrough();

  const [activeTab, setActiveTab] = useState<NavTabKey>(
    route.params?.initialTab || 'dashboard'
  );
  const [showAddActionSheet, setShowAddActionSheet] = useState(false);

  useEffect(() => {
    setTabSwitchHandler((tab) => {
      setActiveTab(tab);
    });
  }, [setTabSwitchHandler]);

  useEffect(() => {
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Tab Screen Content */}
      <View style={styles.tabContentContainer}>
        {activeTab === 'dashboard' && (
          <DashboardScreen
            navigation={navigation}
            onNavigateToTab={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === 'insights' && (
          <InsightsScreen navigation={navigation} isTab={true} />
        )}
        {activeTab === 'calculator' && (
          <CalculatorScreen onNavigateToTab={(tab) => setActiveTab(tab)} />
        )}
        {activeTab === 'history' && <HistoryScreen />}
      </View>

      {/* Floating Pill Bottom Navigation Bar */}
      <FloatingBottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        onPressAdd={() => setShowAddActionSheet(true)}
      />

      {/* Action Sheet triggered by the central (+) button */}
      <AddActionSheet
        visible={showAddActionSheet}
        onClose={() => setShowAddActionSheet(false)}
        onSelectAddLoan={() => navigation.navigate('AddLoan')}
        onSelectLoanForRepayment={(loanId) => navigation.navigate('LoanDetails', { loanId })}
      />

      {/* Profile & Settings In-App Sheet */}
      <ProfileModal
        visible={isProfileModalOpen}
        summary={summary}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  tabContentContainer: {
    flex: 1
  }
});
