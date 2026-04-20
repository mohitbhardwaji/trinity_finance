import React, { useMemo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import type { BorrowerTabParamList } from './types';
import { BorrowerHomeStack } from './stacks/BorrowerHomeStack';
import { BorrowerAgreementsStack } from './stacks/BorrowerAgreementsStack';
import { BorrowerPayStack } from './stacks/BorrowerPayStack';
import { BorrowerRemindersStack } from './stacks/BorrowerRemindersStack';
import { BorrowerProfileStack } from './stacks/BorrowerProfileStack';

const Tab = createBottomTabNavigator<BorrowerTabParamList>();

/** Re-tapping a tab pops its nested stack to this screen (see custom tab bar `onPress`). */
const BORROWER_TAB_STACK_ROOT: Record<
  keyof BorrowerTabParamList,
  { screen: string; params?: { lockedRole: 'Borrower' } }
> = {
  BorrowerHome: { screen: 'BorrowerDashboard' },
  BorrowerAgreements: { screen: 'AgreementsList', params: { lockedRole: 'Borrower' } },
  BorrowerPay: { screen: 'PayHome' },
  BorrowerReminders: { screen: 'BorrowerRemindersHome' },
  BorrowerProfile: { screen: 'BorrowerProfileHome' },
};

const TAB_META: Record<keyof BorrowerTabParamList, { label: string; icon: string }> = {
  BorrowerHome: { label: 'Home', icon: 'home' },
  BorrowerAgreements: { label: 'Agreements', icon: 'file-text' },
  BorrowerPay: { label: 'Pay', icon: 'credit-card' },
  BorrowerReminders: { label: 'Reminders', icon: 'bell' },
  BorrowerProfile: { label: 'Settings', icon: 'settings' },
};

function makeBorrowerTabStyles(colors: AppColors) {
  return StyleSheet.create({
    barWrap: {
      backgroundColor: colors.white,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: 8,
      paddingTop: 8,
    },
    bar: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      alignItems: 'center',
      paddingHorizontal: 4,
      paddingTop: 4,
      paddingBottom: 4,
    },
    tab: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 56,
      paddingVertical: 4,
    },
    item: {
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    payOuter: {
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: -16,
    },
    payInner: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.pistaDeep,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.cardShadow,
      shadowOpacity: 0.12,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 5,
    },
  });
}

function BorrowerTabBar({
  state,
  descriptors,
  navigation,
}: Parameters<NonNullable<React.ComponentProps<typeof Tab.Navigator>['tabBar']>>[0]) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeBorrowerTabStyles(colors), [colors]);

  return (
    <View style={[styles.barWrap, { paddingBottom: Math.max(10, insets.bottom) }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key] ?? {};
          const isFocused = state.index === index;
          const meta = TAB_META[route.name as keyof BorrowerTabParamList] ?? {
            label: (options?.tabBarLabel as string | undefined) ?? options?.title ?? route.name,
            icon: 'circle',
          };
          const isPay = route.name === 'BorrowerPay';

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (event.defaultPrevented) return;

            const stackRoot =
              BORROWER_TAB_STACK_ROOT[route.name as keyof typeof BORROWER_TAB_STACK_ROOT];
            // Always target the stack root so switching tabs (or re-tapping) does not
            // restore a deep route left on that tab.
            navigation.navigate(route.name as keyof BorrowerTabParamList, stackRoot);
          };

          if (isPay) {
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                style={styles.tab}
                hitSlop={10}
                android_ripple={null}
                accessibilityRole="button"
                accessibilityLabel="Record payment"
              >
                <View style={styles.payOuter}>
                  <View style={styles.payInner}>
                    <Feather name="credit-card" size={22} color={colors.white} />
                  </View>
                </View>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.tab}
              hitSlop={10}
              android_ripple={null}
              accessibilityRole="button"
              accessibilityLabel={meta.label}
            >
              <View style={styles.item}>
                <Feather
                  name={meta.icon}
                  size={22}
                  color={isFocused ? colors.primary : colors.mutedText}
                />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function BorrowerTabNavigator() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={props => <BorrowerTabBar {...props} />}>
      <Tab.Screen name="BorrowerHome" component={BorrowerHomeStack} />
      <Tab.Screen name="BorrowerAgreements" component={BorrowerAgreementsStack} />
      <Tab.Screen name="BorrowerPay" component={BorrowerPayStack} />
      <Tab.Screen name="BorrowerReminders" component={BorrowerRemindersStack} />
      <Tab.Screen name="BorrowerProfile" component={BorrowerProfileStack} />
    </Tab.Navigator>
  );
}
