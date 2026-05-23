import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import {
  completeOnboardingWithRefresh,
  fetchIndiaCitiesByState,
  fetchIndiaStates,
  getUserWithRefresh,
  lookupIndianPincode,
} from '../api';
import { logout, setAuthProfileStatus, setAuthTokens } from '../../store/agreementsSlice';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';

function emptyAddress() {
  return { home: '', street: '', landmark: '', city: '', state: '', pincode: '' };
}

type PickerType = 'state' | 'city' | null;

type OnboardingDetailsStyles = ReturnType<typeof makeOnboardingDetailsStyles>;

export function OnboardingDetailsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeOnboardingDetailsStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const { accessToken, refreshToken, persona } = useAppSelector(s => s.auth);
  const { showErrorToast, showSuccessToast } = useErrorToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState(emptyAddress);
  const [submitting, setSubmitting] = useState(false);
  const [stateOptions, setStateOptions] = useState<string[]>([]);
  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [pickerType, setPickerType] = useState<PickerType>(null);
  const [pickerQuery, setPickerQuery] = useState('');

  const canSubmit =
    name.trim().length >= 2 &&
    email.trim().includes('@') &&
    address.state.trim().length > 0 &&
    address.city.trim().length > 0 &&
    address.pincode.trim().length === 6 &&
    !submitting;

  const visiblePickerOptions = useMemo(() => {
    const source = pickerType === 'state' ? stateOptions : cityOptions;
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return source;
    return source.filter(item => item.toLowerCase().includes(q));
  }, [pickerType, stateOptions, cityOptions, pickerQuery]);

  const updateAddress = (key: keyof ReturnType<typeof emptyAddress>, value: string) => {
    setAddress(prev => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      setLoadingStates(true);
      try {
        const states = await fetchIndiaStates();
        if (mounted) {
          setStateOptions(states);
        }
      } catch (_e) {
        if (mounted) {
          showErrorToast('Unable to load states right now. You can still type manually.');
        }
      } finally {
        if (mounted) {
          setLoadingStates(false);
        }
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [showErrorToast]);

  const loadCitiesForState = async (stateValue: string) => {
    if (!stateValue.trim()) {
      setCityOptions([]);
      return;
    }
    setLoadingCities(true);
    try {
      const cities = await fetchIndiaCitiesByState(stateValue);
      setCityOptions(cities);
    } catch (_e) {
      showErrorToast('Unable to load city options right now.');
      setCityOptions([]);
    } finally {
      setLoadingCities(false);
    }
  };

  const handleStatePick = async (stateValue: string) => {
    updateAddress('state', stateValue);
    updateAddress('city', '');
    setPickerType(null);
    setPickerQuery('');
    await loadCitiesForState(stateValue);
  };

  const handlePincodeChange = async (value: string) => {
    const onlyDigits = value.replace(/\D/g, '').slice(0, 6);
    updateAddress('pincode', onlyDigits);
    if (onlyDigits.length !== 6) return;
    try {
      const result = await lookupIndianPincode(onlyDigits);
      if (!result) {
        showErrorToast('Unable to auto-fill address from pincode');
        return;
      }
      updateAddress('state', result.state);
      updateAddress('city', result.city);
      if (!stateOptions.includes(result.state)) {
        setStateOptions(prev => [...prev, result.state].sort((a, b) => a.localeCompare(b)));
      }
      await loadCitiesForState(result.state);
    } catch (_e) {
      showErrorToast('Unable to auto-fill state and city from pincode');
    }
  };

  const handleSubmit = async () => {
    if (!accessToken) {
      dispatch(logout());
      return;
    }
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const nextSession = await completeOnboardingWithRefresh(
        {
          accessToken,
          refreshToken: refreshToken ?? '',
        },
        {
          name: name.trim(),
          email: email.trim(),
          address,
        },
      );
      dispatch(
        setAuthTokens({
          accessToken: nextSession.accessToken,
          refreshToken: nextSession.refreshToken,
        }),
      );
      const userWithSession = await getUserWithRefresh(nextSession);
      dispatch(
        setAuthTokens({
          accessToken: userWithSession.session.accessToken,
          refreshToken: userWithSession.session.refreshToken,
        }),
      );
      showSuccessToast('Profile submitted successfully');
      dispatch(
        setAuthProfileStatus({
          userId: userWithSession.profile.id,
          persona: userWithSession.profile.role === 'lender' ? 'Lender' : 'Borrower',
          backendRole: userWithSession.profile.backend_role,
          onboardingCompleted: userWithSession.profile.onboarding_completed,
          isVerified: userWithSession.profile.is_verified,
          fullName: userWithSession.profile.name ?? undefined,
          email: userWithSession.profile.email ?? undefined,
          address: {
            home: userWithSession.profile.address.home ?? undefined,
            street: userWithSession.profile.address.street ?? undefined,
            landmark: userWithSession.profile.address.landmark ?? undefined,
            city: userWithSession.profile.address.city ?? undefined,
            state: userWithSession.profile.address.state ?? undefined,
            pincode: userWithSession.profile.address.pincode ?? undefined,
          },
        }),
      );
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Onboarding failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const noopRefresh = useCallback(async () => {}, []);
  const { refreshing, onRefresh } = usePullToRefresh(noopRefresh);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? Math.max(insets.top, 12) + 8 : 0}
      >
        <RefreshableScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(28, insets.bottom + 24) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
        >
        <View style={[styles.orb, styles.orbTop]} />
        <View style={[styles.orb, styles.orbBottom]} />

        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <Ionicons name="person-add-outline" size={14} color={colors.primary} />
            <Text style={styles.badgeText}>Onboarding</Text>
          </View>
          <Text style={styles.title}>Complete your profile</Text>
          <Text style={styles.sub}>
            Fill your details to continue as {persona === 'Lender' ? 'a lender' : 'a borrower'}.
          </Text>

          <Text style={styles.section}>Contact details</Text>
          <Field styles={styles} colors={colors} label="Full name" value={name} onChangeText={setName} />
          <Field
            styles={styles}
            colors={colors}
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.section}>Address details</Text>
          <View style={styles.rowTwo}>
            <View style={styles.half}>
              <Field
                styles={styles}
                colors={colors}
                label="Pincode"
                value={address.pincode}
                onChangeText={handlePincodeChange}
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.half}>
              <Field
                styles={styles}
                colors={colors}
                label="Home / Flat"
                value={address.home}
                onChangeText={v => updateAddress('home', v)}
              />
            </View>
          </View>
          <Field
            styles={styles}
            colors={colors}
            label="Street"
            value={address.street}
            onChangeText={v => updateAddress('street', v)}
          />
          <Field
            styles={styles}
            colors={colors}
            label="Landmark"
            value={address.landmark}
            onChangeText={v => updateAddress('landmark', v)}
          />

          <View style={styles.rowTwo}>
            <View style={styles.half}>
              <DropdownField
                styles={styles}
                colors={colors}
                label="State"
                value={address.state}
                placeholder={loadingStates ? 'Loading states...' : 'Select state'}
                onPress={() => setPickerType('state')}
                disabled={loadingStates}
              />
            </View>
            <View style={styles.half}>
              <DropdownField
                styles={styles}
                colors={colors}
                label="City"
                value={address.city}
                placeholder={loadingCities ? 'Loading cities...' : 'Select city'}
                onPress={() => setPickerType('city')}
                disabled={loadingCities || !address.state}
              />
            </View>
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.submitBtn,
              (!canSubmit || submitting) && styles.btnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.submitText}>Submit onboarding</Text>
            )}
          </Pressable>
        </View>
        </RefreshableScrollView>
      </KeyboardAvoidingView>

      <Modal visible={pickerType !== null} animationType="slide" transparent onRequestClose={() => setPickerType(null)}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
        >
          <View style={styles.modalRoot}>
            <Pressable style={styles.modalBackdrop} onPress={() => setPickerType(null)} />
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{pickerType === 'state' ? 'Select state' : 'Select city'}</Text>
              <TextInput
                value={pickerQuery}
                onChangeText={setPickerQuery}
                style={styles.searchInput}
                placeholder={`Search ${pickerType === 'state' ? 'state' : 'city'}`}
                placeholderTextColor={colors.mutedText}
              />
              <ScrollView style={styles.modalList} keyboardShouldPersistTaps="handled">
              {visiblePickerOptions.map(option => (
                <Pressable
                  key={option}
                  style={styles.modalOption}
                  onPress={() => {
                    if (pickerType === 'state') {
                      void handleStatePick(option);
                    } else {
                      updateAddress('city', option);
                      setPickerType(null);
                      setPickerQuery('');
                    }
                  }}
                >
                  <Text style={styles.modalOptionText}>{option}</Text>
                </Pressable>
              ))}
              {visiblePickerOptions.length === 0 ? (
                <Text style={styles.noOptionsText}>No options found.</Text>
              ) : null}
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function Field({
  styles,
  colors,
  label,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize,
}: {
  styles: OnboardingDetailsStyles;
  colors: AppColors;
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: 'default' | 'email-address' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={autoCapitalize ?? 'sentences'}
        placeholder={label}
        placeholderTextColor={colors.mutedText}
      />
    </View>
  );
}

function DropdownField({
  styles,
  colors,
  label,
  value,
  placeholder,
  onPress,
  disabled,
}: {
  styles: OnboardingDetailsStyles;
  colors: AppColors;
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [styles.dropdown, disabled && styles.dropdownDisabled, pressed && styles.btnPressed]}
      >
        <Text style={[styles.dropdownText, !value && styles.dropdownPlaceholder]} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.mutedText} />
      </Pressable>
    </View>
  );
}

function makeOnboardingDetailsStyles(colors: AppColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: 16, paddingBottom: 28 },
  orb: { position: 'absolute', borderRadius: 999 },
  orbTop: {
    width: 220,
    height: 220,
    top: -90,
    right: -70,
    backgroundColor: 'rgba(124,58,237,0.13)',
  },
  orbBottom: {
    width: 190,
    height: 190,
    bottom: -70,
    left: -70,
    backgroundColor: 'rgba(61,90,254,0.11)',
  },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 22,
    padding: 18,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 6,
  },
  badgeRow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
    marginBottom: 8,
  },
  badgeText: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  title: { color: colors.text, fontWeight: '800', fontSize: 25, letterSpacing: -0.4 },
  sub: { color: colors.mutedText, fontSize: 13, lineHeight: 20, marginTop: 6, marginBottom: 14 },
  section: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 10,
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  rowTwo: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  fieldWrap: { marginBottom: 10 },
  label: { color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  dropdown: {
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dropdownText: { color: colors.text, fontSize: 14, flex: 1 },
  dropdownPlaceholder: { color: colors.mutedText },
  dropdownDisabled: { opacity: 0.55 },
  submitBtn: {
    marginTop: 10,
    backgroundColor: colors.primary,
    minHeight: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  submitText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  btnDisabled: { opacity: 0.6 },
  btnPressed: { opacity: 0.9 },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15,23,42,0.35)',
  },
  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 14,
    maxHeight: '72%',
  },
  modalTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 10,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 10,
    minHeight: 44,
    paddingHorizontal: 12,
    color: colors.text,
    marginBottom: 10,
    backgroundColor: colors.surface,
  },
  modalList: {
    minHeight: 120,
  },
  modalOption: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalOptionText: {
    color: colors.text,
    fontSize: 14,
  },
  noOptionsText: {
    color: colors.mutedText,
    textAlign: 'center',
    paddingVertical: 16,
  },
  });
}

