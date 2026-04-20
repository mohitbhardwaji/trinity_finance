import React, { useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { lenderStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import { useTheme } from '../../../theme';
import type { LenderRemindersStackParamList } from '../types';
import { LenderRemindersScreen } from '../../screens/LenderRemindersScreen';

const Stack = createNativeStackNavigator<LenderRemindersStackParamList>();

export function LenderRemindersStack() {
  const { colors } = useTheme();
  const screenOptions = useMemo(() => lenderStackScreenOptions(colors), [colors]);
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="LenderRemindersHome" component={LenderRemindersScreen} options={{ headerTitle: 'Reminders' }} />
    </Stack.Navigator>
  );
}
