import React from 'react';
import { View, Text, Image, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { RootStackParamList } from '../types';
import { LoginScreen } from '../screens/LoginScreen';
import { OtpScreen } from '../screens/OtpScreen';
import { MainScreen } from '../screens/MainScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { AddLoanScreen } from '../screens/AddLoanScreen';
import { LoanDetailsScreen } from '../screens/LoanDetailsScreen';
import { InsightsScreen } from '../screens/InsightsScreen';

import { navigationRef } from './navigationRef';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { colors } = useTheme();

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: '#08131F' }]}>
        <Image
          source={require('../../assets/logo.png')}
          style={styles.splashLogo}
          resizeMode="cover"
        />
        <Text style={styles.splashTitle}>MiniLedger</Text>
        <Text style={styles.splashSubtitle}>Keep track of every rupee.</Text>
        <ActivityIndicator size="small" color="#3E92CC" style={{ marginTop: 24 }} />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background }
        }}
      >
        {!isAuthenticated ? (
          // Auth Stack
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Otp" component={OtpScreen} />
          </>
        ) : (
          // Protected App Stack
          <>
            <Stack.Screen name="Main" component={MainScreen} />
            <Stack.Screen name="Dashboard" component={DashboardScreen} />
            <Stack.Screen
              name="AddLoan"
              component={AddLoanScreen}
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="LoanDetails"
              component={LoanDetailsScreen}
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="Insights"
              component={InsightsScreen}
              options={{ animation: 'slide_from_right' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24
  },
  splashLogo: {
    width: 96,
    height: 96,
    borderRadius: 24,
    marginBottom: 16
  },
  splashTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#F6F1E9',
    letterSpacing: -0.5
  },
  splashSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#A9B8C7',
    marginTop: 4
  }
});
