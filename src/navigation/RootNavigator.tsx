import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import { useAppSelector } from '../store/hooks';
import { AuthNavigator } from '../auth/navigation/AuthNavigator';
import { MainAppNavigator } from './MainAppNavigator';

const Root = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const isLoggedIn = useAppSelector(s => s.auth.isLoggedIn);

  return (
    <Root.Navigator screenOptions={{ headerShown: false }}>
      {!isLoggedIn ? (
        <Root.Screen name="Auth" component={AuthNavigator} />
      ) : (
        <Root.Screen name="Main" component={MainAppNavigator} />
      )}
    </Root.Navigator>
  );
}
