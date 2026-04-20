import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { LenderHomeStackParamList } from '../types';
import { LenderHomeScreen } from '../../screens/LenderHomeScreen';
import { LenderHomeSeeAllBorrowersScreen } from '../../screens/home/LenderHomeSeeAllBorrowersScreen';
import { LenderHomeSeeAllRecentFocusScreen } from '../../screens/home/LenderHomeSeeAllRecentFocusScreen';
import { LenderHomeSeeAllUpcomingScreen } from '../../screens/home/LenderHomeSeeAllUpcomingScreen';
import { LenderHomeSeeAllReceivedScreen } from '../../screens/home/LenderHomeSeeAllReceivedScreen';

const Stack = createNativeStackNavigator<LenderHomeStackParamList>();

export function LenderHomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="LenderDashboard" component={LenderHomeScreen} />
      <Stack.Screen name="HomeSeeAllBorrowers" component={LenderHomeSeeAllBorrowersScreen} />
      <Stack.Screen name="HomeSeeAllRecentFocus" component={LenderHomeSeeAllRecentFocusScreen} />
      <Stack.Screen name="HomeSeeAllUpcoming" component={LenderHomeSeeAllUpcomingScreen} />
      <Stack.Screen name="HomeSeeAllReceived" component={LenderHomeSeeAllReceivedScreen} />
    </Stack.Navigator>
  );
}
