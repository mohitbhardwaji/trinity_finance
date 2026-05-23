import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import { useAppSelector } from '../store/hooks';
import { AuthNavigator } from '../auth/navigation/AuthNavigator';
import { MainAppNavigator } from './MainAppNavigator';
import { OnboardingDetailsScreen } from '../auth/screens/OnboardingDetailsScreen';
import { ApprovalPendingScreen } from '../auth/screens/ApprovalPendingScreen';
import { useAppGate } from '../state/appGate/AppGateContext';

const Root = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { isLoggedIn, onboardingCompleted, isVerified } = useAppSelector(s => s.auth);
  const { refresh } = useAppGate();

  React.useEffect(() => {
    void refresh();
  }, [refresh, isLoggedIn, onboardingCompleted, isVerified]);

  return (
    <Root.Navigator screenOptions={{ headerShown: false }}>
      {!isLoggedIn ? (
        <Root.Screen name="Auth" component={AuthNavigator} />
      ) : !onboardingCompleted ? (
        <Root.Screen name="Onboarding" component={OnboardingDetailsScreen} />
      ) : !isVerified ? (
        <Root.Screen name="ApprovalPending" component={ApprovalPendingScreen} />
      ) : (
        <Root.Screen name="Main" component={MainAppNavigator} />
      )}
    </Root.Navigator>
  );
}
