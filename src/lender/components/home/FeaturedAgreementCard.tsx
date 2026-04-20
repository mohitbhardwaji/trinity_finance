import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../../theme/colors';
import { useTheme } from '../../../theme';
import type { Agreement } from '../../../types';

export function FeaturedAgreementCard({
  agreement,
  primaryLine,
  secondaryLine,
  amountLabel,
  onPress,
}: {
  agreement: Agreement;
  primaryLine: string;
  secondaryLine: string;
  amountLabel: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeFeaturedAgreementCardStyles(colors), [colors]);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.featureCard, pressed && styles.featureCardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`Open agreement ${agreement.title}`}
    >
      <View style={styles.featureLeft}>
        <Text style={styles.featurePrimary}>{primaryLine}</Text>
        <Text style={styles.featureSecondary} numberOfLines={1}>
          {secondaryLine}
        </Text>
        <Text style={styles.featureMeta}>Pending instalments</Text>
        <Text style={styles.featureAmount}>{amountLabel}</Text>
        <View style={styles.featureDetailsBtn}>
          <Text style={styles.featureDetailsBtnText}>Details</Text>
        </View>
      </View>
      <View style={styles.featureRight}>
        <View style={styles.featureArtBg} />
        <View style={styles.featureArtPattern}>
          <Ionicons name="business" size={56} color="rgba(61, 90, 254, 0.22)" />
        </View>
        <View style={styles.featureArtShine} />
      </View>
    </Pressable>
  );
}

function makeFeaturedAgreementCardStyles(colors: AppColors) {
  return StyleSheet.create({
  featureCard: {
    flexDirection: 'row',
    borderRadius: 22,
    overflow: 'hidden',
    minHeight: 148,
    backgroundColor: colors.cardBlue,
    borderWidth: 1,
    borderColor: 'rgba(61, 90, 254, 0.12)',
  },
  featureCardPressed: { opacity: 0.96 },
  featureLeft: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    gap: 4,
    minWidth: 0,
  },
  featurePrimary: { fontSize: 13, fontWeight: '800', color: colors.text },
  featureSecondary: { fontSize: 12, color: colors.mutedText, fontWeight: '500' },
  featureMeta: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: '700',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  featureAmount: {
    marginTop: 4,
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.6,
  },
  featureDetailsBtn: {
    alignSelf: 'flex-start',
    marginTop: 12,
    backgroundColor: 'rgba(17, 24, 39, 0.88)',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },
  featureDetailsBtnText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  featureRight: {
    width: '38%',
    maxWidth: 140,
    position: 'relative',
    overflow: 'hidden',
  },
  featureArtBg: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(61, 90, 254, 0.12)',
  },
  featureArtPattern: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
  },
  featureArtShine: {
    position: 'absolute',
    right: -20,
    top: -30,
    width: 100,
    height: 120,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.35)',
    transform: [{ rotate: '25deg' }],
  },
  });
}
