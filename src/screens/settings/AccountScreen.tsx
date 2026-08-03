import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { logout, setAuthProfileStatus, setAuthTokens } from '../../store/agreementsSlice';
import { deleteAccountWithRefresh, getUserWithRefresh } from '../../auth/api';
import { mapUserProfileToAuthStatus } from '../../auth/mapUserProfileToAuthStatus';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useErrorToast } from '../../components/ErrorToastProvider';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import { profileInitials } from '../../utils/currency';

const DELETE_CONFIRM_PHRASE = 'delete account';

function matchesDeleteConfirm(input: string): boolean {
  return input.trim().toLowerCase() === DELETE_CONFIRM_PHRASE;
}

export function AccountScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeAccountScreenStyles(colors), [colors]);
  const modalStyles = useMemo(() => makeAccountModalStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const { auth } = useAppSelector(s => s);
  const { showErrorToast, showSuccessToast } = useErrorToast();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  function InfoBox({
    label,
    value,
    icon,
  }: {
    label: string;
    value: string;
    icon: 'person-outline' | 'call-outline' | 'mail-outline' | 'home-outline' | 'location-outline';
  }) {
    return (
      <View style={styles.infoBox}>
        <View style={styles.infoHeader}>
          <Ionicons name={icon} size={14} color={colors.primary} />
          <Text style={styles.infoLabel}>{label}</Text>
        </View>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    );
  }

  const profile = {
    name: auth.fullName?.trim() || 'User',
    email: auth.email?.trim() || '—',
    phone: auth.phone ? `+${auth.phone}` : '+91 —',
    role: auth.persona,
    address: auth.address,
  };
  const addressLine1 = [profile.address?.home, profile.address?.street].filter(Boolean).join(', ') || '—';
  const addressLine2 =
    [profile.address?.landmark, profile.address?.city, profile.address?.state, profile.address?.pincode]
      .filter(Boolean)
      .join(', ') || '—';
  const avatarLabel = profileInitials(profile.name, profile.role === 'Lender' ? 'L' : 'B');

  const openDeleteModal = () => {
    setDeleteConfirmInput('');
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (deletingAccount) return;
    setDeleteModalOpen(false);
    setDeleteConfirmInput('');
  };

  const confirmDeleteAccount = () => {
    if (!matchesDeleteConfirm(deleteConfirmInput)) return;
    const accessToken = auth.accessToken;
    const refreshToken = auth.refreshToken;
    if (!accessToken || !refreshToken) {
      showErrorToast('Please sign in again');
      return;
    }
    setDeletingAccount(true);
    void (async () => {
      try {
        await deleteAccountWithRefresh({
          accessToken,
          refreshToken,
        });
        showSuccessToast('Your account has been deleted');
        setDeleteModalOpen(false);
        dispatch(logout());
      } catch (e) {
        showErrorToast(
          e instanceof Error
            ? e.message
            : 'Could not delete account. The service may be unavailable — try again or contact support.',
        );
      } finally {
        setDeletingAccount(false);
      }
    })();
  };

  const deletePhraseOk = matchesDeleteConfirm(deleteConfirmInput);

  const syncProfile = useCallback(async () => {
    const accessToken = auth.accessToken;
    const refreshToken = auth.refreshToken;
    if (!accessToken || !refreshToken) return;
    try {
      const result = await getUserWithRefresh({ accessToken, refreshToken });
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      dispatch(setAuthProfileStatus(mapUserProfileToAuthStatus(result.profile)));
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not refresh profile');
    }
  }, [auth.accessToken, auth.refreshToken, dispatch, showErrorToast]);

  const { refreshing, onRefresh } = usePullToRefresh(syncProfile);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        contentContainerStyle={styles.wrap}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={[styles.orb, styles.orbTop]} />
        <View style={[styles.orb, styles.orbBottom]} />

        <View style={styles.heroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>{avatarLabel}</Text>
          </View>
          <Text style={styles.name}>{profile.name}</Text>
          <Text style={styles.meta}>Hy there - Profile details synced from your account</Text>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{profile.role}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact information</Text>
          <View style={styles.gridTwo}>
            <InfoBox label="Full name" value={profile.name} icon="person-outline" />
            <InfoBox label="Phone" value={profile.phone} icon="call-outline" />
          </View>
          <InfoBox label="Email" value={profile.email} icon="mail-outline" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Address</Text>
          <InfoBox label="Address line 1" value={addressLine1} icon="home-outline" />
          <InfoBox label="Address line 2" value={addressLine2} icon="location-outline" />
        </View>

        <Text style={styles.dangerSectionLabel}>Account actions</Text>
        <View style={styles.dangerCard}>
          <View style={styles.dangerHeader}>
            <View style={styles.dangerIconWrap}>
              <Ionicons name="warning-outline" size={22} color={colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.dangerTitle}>Delete account</Text>
              <Text style={styles.dangerBody}>
                Permanently remove your account and sign out. This cannot be undone. Active loans and history may be
                retained per your administrator’s policy.
              </Text>
            </View>
          </View>
          <Pressable
            onPress={openDeleteModal}
            style={({ pressed }) => [styles.deleteBtn, pressed && styles.deleteBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Delete my account"
          >
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={styles.deleteBtnText}>Delete my account</Text>
          </Pressable>
        </View>
      </RefreshableScrollView>

      <Modal visible={deleteModalOpen} transparent animationType="fade" onRequestClose={closeDeleteModal}>
        <View style={modalStyles.root}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeDeleteModal} accessibilityLabel="Close dialog" />
          <View style={modalStyles.card}>
            <View style={modalStyles.cardHeader}>
              <View style={modalStyles.iconWrap}>
                <Ionicons name="trash-outline" size={22} color={colors.danger} />
              </View>
              <Text style={modalStyles.title}>Delete your account?</Text>
            </View>
            <Text style={modalStyles.body}>
              This will request deletion of your account on the server and sign you out. Type{' '}
              <Text style={modalStyles.phraseHint}>{DELETE_CONFIRM_PHRASE}</Text> below to confirm.
            </Text>
            <TextInput
              style={modalStyles.input}
              value={deleteConfirmInput}
              onChangeText={setDeleteConfirmInput}
              placeholder={DELETE_CONFIRM_PHRASE}
              placeholderTextColor={colors.mutedText}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              editable={!deletingAccount}
            />
            <View style={modalStyles.actions}>
              <Pressable
                onPress={closeDeleteModal}
                disabled={deletingAccount}
                style={({ pressed }) => [modalStyles.btnSecondary, pressed && modalStyles.btnPressed]}
              >
                <Text style={modalStyles.btnSecondaryText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={confirmDeleteAccount}
                disabled={!deletePhraseOk || deletingAccount}
                style={({ pressed }) => [
                  modalStyles.btnDanger,
                  (!deletePhraseOk || deletingAccount) && modalStyles.btnDangerDisabled,
                  deletePhraseOk && !deletingAccount && pressed && modalStyles.btnPressed,
                ]}
              >
                {deletingAccount ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text
                    style={[
                      modalStyles.btnDangerText,
                      !deletePhraseOk && modalStyles.btnDangerTextDisabled,
                    ]}
                  >
                    Delete permanently
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function makeAccountScreenStyles(colors: AppColors) {
  return StyleSheet.create({
  wrap: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbTop: {
    width: 200,
    height: 200,
    top: -85,
    right: -70,
    backgroundColor: 'rgba(124,58,237,0.12)',
  },
  orbBottom: {
    width: 170,
    height: 170,
    left: -70,
    bottom: -70,
    backgroundColor: 'rgba(61,90,254,0.1)',
  },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.white,
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 16,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 5,
  },
  avatar: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarLetter: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.primary,
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.4,
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: colors.mutedText,
  },
  pill: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.purpleSoft,
    borderWidth: 1,
    borderColor: colors.purpleBorder,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.purple,
    textTransform: 'capitalize',
  },
  section: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.white,
    padding: 12,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.1,
    marginBottom: 2,
  },
  gridTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  infoBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  infoValue: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
    lineHeight: 19,
  },
  dangerSectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 4,
    marginBottom: 4,
    marginLeft: 4,
  },
  dangerCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.35)',
    backgroundColor: colors.dangerSoft,
    padding: 14,
    gap: 14,
  },
  dangerHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  dangerIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.25)',
  },
  dangerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  dangerBody: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedText,
    fontWeight: '500',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.danger,
  },
  deleteBtnPressed: { opacity: 0.92 },
  deleteBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.danger,
  },
  });
}

function makeAccountModalStyles(colors: AppColors) {
  return StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 18, fontWeight: '800', color: colors.text },
  body: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.mutedText,
    marginBottom: 12,
  },
  phraseHint: { fontWeight: '800', color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btnSecondary: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  btnSecondaryText: { fontSize: 15, fontWeight: '700', color: colors.mutedText },
  btnDanger: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: colors.danger,
  },
  btnDangerDisabled: { opacity: 0.45 },
  btnDangerText: { fontSize: 15, fontWeight: '700', color: colors.white },
  btnDangerTextDisabled: { opacity: 0.85 },
  btnPressed: { opacity: 0.88 },
  });
}
