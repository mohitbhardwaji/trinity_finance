import React, { useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { borrowerStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import { useTheme } from '../../../theme';
import type { BorrowerRemindersStackParamList } from '../types';
import { BorrowerRemindersScreen } from '../../screens/BorrowerRemindersScreen';

const Stack = createNativeStackNavigator<BorrowerRemindersStackParamList>();

export function BorrowerRemindersStack() {
  const { colors } = useTheme();
  const screenOptions = useMemo(() => borrowerStackScreenOptions(colors), [colors]);
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="BorrowerRemindersHome"
        component={BorrowerRemindersScreen}
        options={{ headerTitle: 'Reminders' }}
      />
    </Stack.Navigator>
  );
}
