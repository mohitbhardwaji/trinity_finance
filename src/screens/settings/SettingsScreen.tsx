import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { TabScreenHeader } from '../../components/navigation/AppChromeHeader';
import { useAppDispatch } from '../../store/hooks';
import { logout } from '../../store/agreementsSlice';
import { sharedStyles } from '../../styles/sharedStyles';
import { colors } from '../../theme';
import type { MainAppStackParamList } from '../../navigation/types';

type AppStackNav = NativeStackNavigationProp<MainAppStackParamList>;

function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

function Row({
  icon,
  label,
  onPress,
  danger,
  showChevron = true,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  danger?: boolean;
  showChevron?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={[styles.rowIconWrap, danger && styles.rowIconDanger]}>
        <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.primary} />
      </View>
      <Text style={[styles.rowLabel, danger && styles.rowLabelDanger]}>{label}</Text>
      {showChevron ? <Ionicons name="chevron-forward" size={18} color={colors.mutedText} /> : null}
    </Pressable>
  );
}

export function SettingsScreen({ borrowerTabLayout }: { borrowerTabLayout?: boolean } = {}) {
  const rawNav = useNavigation();
  const navigation = rawNav as unknown as AppStackNav;
  const dispatch = useAppDispatch();

  const body = (
    <>
      <SectionTitle>Account</SectionTitle>
        <View style={styles.card}>
          <Row
            icon="person-circle-outline"
            label="Account"
            onPress={() => navigation.navigate('Account')}
          />
        </View>

        <SectionTitle>App</SectionTitle>
        <View style={styles.card}>
          <Row
            icon="notifications-outline"
            label="Notifications"
            onPress={() => navigation.navigate('Notifications')}
          />
          <View style={styles.divider} />
          <Row
            icon="document-text-outline"
            label="Terms & conditions"
            onPress={() => navigation.navigate('Legal', { kind: 'terms' })}
          />
          <View style={styles.divider} />
          <Row
            icon="shield-checkmark-outline"
            label="Privacy policy"
            onPress={() => navigation.navigate('Legal', { kind: 'privacy' })}
          />
        </View>

        <View style={styles.card}>
          <Row
            icon="log-out-outline"
            label="Log out"
            onPress={() => dispatch(logout())}
            danger
            showChevron={false}
          />
        </View>
    </>
  );

  if (borrowerTabLayout) {
    return (
      <SafeAreaView style={sharedStyles.screen} edges={['top', 'left', 'right', 'bottom']}>
        <ScrollView
          style={sharedStyles.screen}
          contentContainerStyle={[sharedStyles.listContent, styles.tabContent]}
          showsVerticalScrollIndicator={false}
        >
          <TabScreenHeader title="Settings" variant="borrower" />
          {body}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView
        style={sharedStyles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 8,
  },
  tabContent: {
    paddingBottom: 32,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 8,
    marginBottom: 4,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  rowPressed: {
    backgroundColor: colors.surface,
  },
  rowIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconDanger: {
    backgroundColor: colors.dangerSoft,
  },
  rowLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  rowLabelDanger: {
    color: colors.danger,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: 62,
  },
});
