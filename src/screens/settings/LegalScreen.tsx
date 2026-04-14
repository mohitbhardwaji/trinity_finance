import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { sharedStyles } from '../../styles/sharedStyles';
import { colors } from '../../theme';
import type { MainAppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MainAppStackParamList, 'Legal'>;

const TERMS = `Raghav Capital — Terms & conditions (demo)

These terms are placeholder copy for development and testing.

1. You use this app at your own risk while it is in preview.
2. Loan agreements shown here are sample data unless connected to a live system.
3. We may update these terms as the product matures.

For questions, contact your product team.`;

const PRIVACY = `Raghav Capital — Privacy policy (demo)

This privacy policy is placeholder copy.

• We designed this build for demos; do not enter real financial or government IDs unless your deployment is secured.
• Notification and reminder features may open external apps (e.g. phone, WhatsApp) with content you trigger.
• A production app should include lawful bases, retention, and data subject rights per your jurisdiction.

Consult legal counsel before shipping to users.`;

export function LegalScreen({ route }: Props) {
  const body = route.params.kind === 'terms' ? TERMS : PRIVACY;

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView
        style={sharedStyles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator
      >
        <Text style={styles.body}>{body}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.text,
  },
});
