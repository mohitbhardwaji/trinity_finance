import React, { useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme';
import { useAppDispatch } from '../../store/hooks';
import { login } from '../../store/agreementsSlice';

const LOGO = require('../../assets/logo.png');

function GoogleGlyph({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <Path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <Path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <Path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </Svg>
  );
}

const shadowLift = Platform.select({
  ios: {
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
  },
  android: { elevation: 14 },
  default: {},
});

const shadowSoft = Platform.select({
  ios: {
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
  },
  android: { elevation: 8 },
  default: {},
});

const shadowButton = Platform.select({
  ios: {
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
  },
  android: { elevation: 6 },
  default: {},
});

export function LoginScreen() {
  const dispatch = useAppDispatch();
  const [rolePickerOpen, setRolePickerOpen] = useState(false);

  const finishGoogleDemo = (persona: 'Lender' | 'Borrower') => {
    setRolePickerOpen(false);
    dispatch(login({ persona }));
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.bgWash} />
      <View style={[styles.orb, styles.orb1]} />
      <View style={[styles.orb, styles.orb2]} />
      <View style={[styles.orb, styles.orb3]} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroPlate, shadowLift]}>
          <View style={styles.heroInner}>
            <Image
              source={LOGO}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Raghav Capital"
            />
            <View style={styles.brandNameRow}>
              <Text style={styles.brandRaghav}>Raghav </Text>
              <Text style={styles.brandCapital}>Capital</Text>
            </View>
            <View style={styles.taglineRow}>
              <View style={styles.taglineLine} />
              <Text style={styles.tagline}>MONEY LENDING MADE EASY</Text>
              <View style={styles.taglineLine} />
            </View>
            <View style={styles.trustRow}>
              <View style={styles.trustPill}>
                <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
                <Text style={styles.trustPillText}>Encrypted</Text>
              </View>
              <View style={styles.trustPill}>
                <Ionicons name="lock-closed" size={14} color={colors.purple} />
                <Text style={styles.trustPillText}>Bank-grade</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.googleCard, shadowSoft]}>
          <Text style={styles.sectionLabel}>Sign in</Text>
          <Pressable
            style={({ pressed }) => [styles.googleBtn, pressed && styles.googleBtnPressed]}
            onPress={() => setRolePickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
          >
            <View style={styles.googleIconWrap}>
              <GoogleGlyph size={22} />
            </View>
            <Text style={styles.googleBtnText}>Continue with Google</Text>
          </Pressable>
          <Text style={styles.demoHint}>
            Demo build — Google OAuth will wire to your backend. You’ll pick a workspace to explore the app.
          </Text>
        </View>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or try the demo directly</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.demoRow}>
          <Pressable
            style={({ pressed }) => [styles.demoBtn, styles.demoBtnInvestor, pressed && styles.demoBtnPressed]}
            onPress={() => dispatch(login({ persona: 'Lender' }))}
          >
            <Ionicons name="trending-up" size={20} color={colors.white} />
            <Text style={styles.demoBtnTextLight}>Investor</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.demoBtn, styles.demoBtnBorrower, pressed && styles.demoBtnPressed]}
            onPress={() => dispatch(login({ persona: 'Borrower' }))}
          >
            <Ionicons name="wallet" size={20} color={colors.primary} />
            <Text style={styles.demoBtnTextDark}>Borrower</Text>
          </Pressable>
        </View>

        <Text style={styles.legal}>
          By continuing you agree to our Terms & Privacy. Google sign-in uses secure tokens; we never store your
          password.
        </Text>
      </ScrollView>

      <Modal
        visible={rolePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRolePickerOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdropFill}
            onPress={() => setRolePickerOpen(false)}
            accessibilityLabel="Close"
          />
          <View style={[styles.modalCard, shadowButton]}>
            <View style={styles.modalGlyph}>
              <GoogleGlyph size={28} />
            </View>
            <Text style={styles.modalTitle}>Choose workspace</Text>
            <Text style={styles.modalSub}>Demo mode — select how you want to explore Raghav Capital.</Text>
            <Pressable
              style={({ pressed }) => [styles.modalChoice, styles.modalChoicePrimary, pressed && styles.modalChoicePressed]}
              onPress={() => finishGoogleDemo('Lender')}
            >
              <Ionicons name="briefcase-outline" size={22} color={colors.white} />
              <Text style={styles.modalChoiceTextLight}>Continue as investor</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.modalChoice, styles.modalChoiceOutline, pressed && styles.modalChoicePressed]}
              onPress={() => finishGoogleDemo('Borrower')}
            >
              <Ionicons name="wallet-outline" size={22} color={colors.primary} />
              <Text style={styles.modalChoiceTextDark}>Continue as borrower</Text>
            </Pressable>
            <Pressable style={styles.modalCancel} onPress={() => setRolePickerOpen(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.primarySoft,
  },
  bgWash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.purpleSoft,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.45,
  },
  orb1: {
    width: 280,
    height: 280,
    backgroundColor: 'rgba(61,90,254,0.14)',
    top: -80,
    right: -60,
  },
  orb2: {
    width: 200,
    height: 200,
    backgroundColor: 'rgba(124,58,237,0.12)',
    bottom: 120,
    left: -70,
  },
  orb3: {
    width: 140,
    height: 140,
    backgroundColor: 'rgba(61,90,254,0.08)',
    top: '38%',
    right: -30,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 20,
  },
  heroPlate: {
    borderRadius: 24,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.white,
    borderLeftColor: colors.white,
    borderRightColor: colors.purpleHairline,
    borderBottomColor: colors.dividerTint,
    overflow: 'hidden',
  },
  heroInner: {
    paddingVertical: 28,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  logo: {
    width: '100%',
    maxWidth: 300,
    height: 150,
    marginBottom: 8,
  },
  brandNameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'baseline',
    marginTop: 4,
  },
  brandRaghav: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -0.6,
  },
  brandCapital: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.purple,
    letterSpacing: -0.6,
  },
  taglineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingHorizontal: 8,
    maxWidth: 340,
  },
  taglineLine: {
    flex: 1,
    maxWidth: 48,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.primaryMuted,
    opacity: 0.85,
  },
  tagline: {
    fontSize: 10,
    fontWeight: '800',
    color: '#4B5563',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 20,
    justifyContent: 'center',
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  trustPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  googleCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.purpleHairline,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.mutedText,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 14,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderTopColor: colors.white,
    borderLeftColor: colors.white,
    borderRightColor: colors.primaryBorder,
    borderBottomColor: colors.dividerTint,
    ...shadowButton,
  },
  googleBtnPressed: {
    opacity: 0.92,
    transform: [{ translateY: 1 }],
  },
  googleIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  demoHint: {
    marginTop: 14,
    fontSize: 12,
    color: colors.mutedText,
    lineHeight: 18,
    textAlign: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.dividerTint,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  demoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    borderWidth: 1,
  },
  demoBtnInvestor: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.28,
        shadowRadius: 8,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  demoBtnBorrower: {
    backgroundColor: colors.white,
    borderColor: colors.primaryBorder,
    ...Platform.select({
      ios: {
        shadowColor: colors.cardShadow,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  demoBtnPressed: { opacity: 0.9 },
  demoBtnTextLight: { fontSize: 15, fontWeight: '700', color: colors.white },
  demoBtnTextDark: { fontSize: 15, fontWeight: '700', color: colors.primary },
  legal: {
    fontSize: 11,
    color: colors.mutedText,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalBackdropFill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(49,46,129,0.42)',
  },
  modalCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.purpleHairline,
  },
  modalGlyph: {
    alignSelf: 'center',
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  modalSub: {
    marginTop: 8,
    fontSize: 14,
    color: colors.mutedText,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    borderRadius: 14,
    marginBottom: 10,
  },
  modalChoicePrimary: {
    backgroundColor: colors.primary,
  },
  modalChoiceOutline: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  modalChoicePressed: { opacity: 0.9 },
  modalChoiceTextLight: { fontSize: 16, fontWeight: '700', color: colors.white },
  modalChoiceTextDark: { fontSize: 16, fontWeight: '700', color: colors.primary },
  modalCancel: {
    marginTop: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.mutedText,
  },
});
