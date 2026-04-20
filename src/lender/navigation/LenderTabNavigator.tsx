import React, { useMemo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import type { LenderTabParamList } from './types';
import { LenderHomeStack } from './stacks/LenderHomeStack';
import { LenderAgreementsStack } from './stacks/LenderAgreementsStack';
import { LenderBorrowersStack } from './stacks/LenderBorrowersStack';
import { LenderRemindersStack } from './stacks/LenderRemindersStack';
import { LenderCreatePlaceholderScreen } from '../screens/LenderCreatePlaceholderScreen';

const Tab = createBottomTabNavigator<LenderTabParamList>();

/** Re-tapping a tab pops its nested stack to this screen (see custom tab bar `onPress`). */
const LENDER_TAB_STACK_ROOT: Record<
  Exclude<keyof LenderTabParamList, 'LenderCreate'>,
  { screen: string }
> = {
  LenderHome: { screen: 'LenderDashboard' },
  LenderAgreements: { screen: 'AgreementsList' },
  LenderBorrowers: { screen: 'BorrowersList' },
  LenderReminders: { screen: 'LenderRemindersHome' },
};

const TAB_META: Record<keyof LenderTabParamList, { label: string; icon: string }> = {
  LenderHome: { label: 'Home', icon: 'home' },
  LenderAgreements: { label: 'Agreements', icon: 'file-text' },
  LenderCreate: { label: 'Create', icon: 'plus' },
  LenderBorrowers: { label: 'Borrowers', icon: 'users' },
  LenderReminders: { label: 'Reminders', icon: 'bell' },
};

function makeLenderTabStyles(colors: AppColors) {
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
      minWidth: 64,
      paddingVertical: 4,
    },
    item: {
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    createOuter: {
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: -16,
    },
    createInner: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.primary,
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

function LenderTabBar({
  state,
  descriptors,
  navigation,
}: Parameters<NonNullable<React.ComponentProps<typeof Tab.Navigator>['tabBar']>>[0]) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeLenderTabStyles(colors), [colors]);

  return (
    <View style={[styles.barWrap, { paddingBottom: Math.max(10, insets.bottom) }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key] ?? {};
          const isFocused = state.index === index;
          const meta = TAB_META[route.name as keyof LenderTabParamList] ?? {
            label: (options?.tabBarLabel as string | undefined) ?? options?.title ?? route.name,
            icon: 'circle',
          };
          const isCreate = route.name === 'LenderCreate';

            const onPress = () => {
            if (isCreate) {
              navigation.navigate('LenderAgreements', {
                screen: 'SelectAgreementType',
                params: { lenderOnly: true },
              });
              return;
            }
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (event.defaultPrevented) return;

            // Always target the stack root so switching tabs (or re-tapping) does not
            // restore a deep route left on that tab (e.g. agreement detail opened from home).
            const stackRoot =
              LENDER_TAB_STACK_ROOT[route.name as keyof typeof LENDER_TAB_STACK_ROOT];
            navigation.navigate(route.name as keyof typeof LENDER_TAB_STACK_ROOT, stackRoot);
          };

          if (isCreate) {
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                style={styles.tab}
                hitSlop={10}
                android_ripple={null}
                accessibilityRole="button"
                accessibilityLabel="Create new agreement"
              >
                <View style={styles.createOuter}>
                  <View style={styles.createInner}>
                    <Feather name="plus" size={26} color={colors.white} />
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

export function LenderTabNavigator() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={props => <LenderTabBar {...props} />}>
      <Tab.Screen name="LenderHome" component={LenderHomeStack} />
      <Tab.Screen name="LenderAgreements" component={LenderAgreementsStack} />
      <Tab.Screen name="LenderCreate" component={LenderCreatePlaceholderScreen} />
      <Tab.Screen name="LenderBorrowers" component={LenderBorrowersStack} />
      <Tab.Screen name="LenderReminders" component={LenderRemindersStack} />
    </Tab.Navigator>
  );
}
