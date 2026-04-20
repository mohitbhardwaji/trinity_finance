import React, { useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import type { MainAppStackParamList } from './types';
import { MainRoleNavigator } from './MainRoleNavigator';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { AccountScreen } from '../screens/settings/AccountScreen';
import { LegalScreen } from '../screens/settings/LegalScreen';
import { HelpScreen } from '../screens/settings/HelpScreen';
import { PendingApprovalsListScreen } from '../screens/settings/PendingApprovalsListScreen';
import { PendingUserDetailScreen } from '../screens/settings/PendingUserDetailScreen';

const Stack = createNativeStackNavigator<MainAppStackParamList>();

export function MainAppNavigator() {
  const { colors } = useTheme();

  const headerScreenOptions = useMemo(
    () => ({
      headerShown: true as const,
      headerShadowVisible: false,
      headerStyle: { backgroundColor: colors.bg },
      headerTintColor: colors.text,
      headerTitleStyle: { fontWeight: '800' as const },
      headerBackTitleVisible: false,
    }),
    [colors],
  );

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={MainRoleNavigator} />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          ...headerScreenOptions,
          headerTitle: 'Settings',
        }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{
          ...headerScreenOptions,
          headerTitle: 'Notifications',
        }}
      />
      <Stack.Screen
        name="Account"
        component={AccountScreen}
        options={{
          ...headerScreenOptions,
          headerTitle: 'Account',
        }}
      />
      <Stack.Screen
        name="Help"
        component={HelpScreen}
        options={{
          ...headerScreenOptions,
          headerTitle: 'Help & support',
        }}
      />
      <Stack.Screen
        name="Legal"
        component={LegalScreen}
        options={({ route }) => ({
          ...headerScreenOptions,
          headerTitle: route.params.kind === 'terms' ? 'Terms & conditions' : 'Privacy policy',
        })}
      />
      <Stack.Screen
        name="PendingApprovals"
        component={PendingApprovalsListScreen}
        options={{
          ...headerScreenOptions,
          headerTitle: 'Pending approvals',
        }}
      />
      <Stack.Screen
        name="PendingUserDetail"
        component={PendingUserDetailScreen}
        options={{
          ...headerScreenOptions,
          headerTitle: 'User detail',
        }}
      />
    </Stack.Navigator>
  );
}
