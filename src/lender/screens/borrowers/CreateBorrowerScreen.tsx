import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppColors } from '../../../theme/colors';
import { useSharedStyles, useTheme } from '../../../theme';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useErrorToast } from '../../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../../hooks/usePullToRefresh';
import { createBorrowerWithRefresh, fetchIndiaCitiesByState, fetchIndiaStates, lookupIndianPincode } from '../../../auth/api';
import { setAuthTokens } from '../../../store/agreementsSlice';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import type { LenderBorrowersStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<LenderBorrowersStackParamList, 'CreateBorrower'>;

type BorrowerDraft = {
  name: string;
  phone: string;
  email: string;
  home: string;
  street: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
};
type BorrowerErrors = Partial<Record<keyof BorrowerDraft, string>>;

function emptyDraft(): BorrowerDraft {
  return {
    name: '',
    phone: '',
    email: '',
    home: '',
    street: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
  };
}

function makeCreateBorrowerStyles(colors: AppColors) {
  return StyleSheet.create({
    content: { paddingTop: 10 },
    hero: {
      backgroundColor: colors.white,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
    },
    heroIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    heroTitle: { fontSize: 19, fontWeight: '800', color: colors.text },
    heroSub: { marginTop: 4, fontSize: 13, color: colors.mutedText, lineHeight: 18 },
    ownerCard: {
      backgroundColor: '#F8FAFF',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      padding: 12,
    },
    ownerLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedText, textTransform: 'uppercase' },
    ownerValue: { marginTop: 4, fontSize: 14, fontWeight: '700', color: colors.text },
    ownerMeta: { marginTop: 2, fontSize: 12, color: colors.mutedText },
    sectionCard: {
      backgroundColor: colors.white,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 8,
    },
    sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    rowTwo: { flexDirection: 'row', gap: 8 },
    halfInput: { flex: 1 },
    phoneWrap: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.white,
      flexDirection: 'row',
      alignItems: 'center',
    },
    phonePrefix: {
      minHeight: 48,
      paddingHorizontal: 12,
      borderRightWidth: 1,
      borderRightColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#F8FAFF',
      borderTopLeftRadius: 12,
      borderBottomLeftRadius: 12,
    },
    phonePrefixText: { fontSize: 14, fontWeight: '700', color: colors.text },
    phoneInput: { flex: 1, color: colors.text, paddingHorizontal: 12, fontSize: 14 },
    dropdownField: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.white,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    dropdownDisabled: { opacity: 0.55 },
    dropdownText: { fontSize: 14, color: colors.text },
    dropdownPlaceholder: { color: colors.mutedText },
    modalRoot: { flex: 1, justifyContent: 'flex-end' },
    modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.35)' },
    modalCard: {
      backgroundColor: colors.white,
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      padding: 14,
      gap: 10,
    },
    modalTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
    optionRow: {
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    optionText: { fontSize: 14, color: colors.text },
    emptyHint: { textAlign: 'center', color: colors.mutedText, paddingVertical: 18 },
    inputError: { borderColor: colors.danger },
    errorText: { color: colors.danger, fontSize: 11, marginTop: -2 },
    primaryDisabled: { opacity: 0.55 },
  });
}

export function CreateBorrowerScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeCreateBorrowerStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();
  const { showErrorToast, showSuccessToast } = useErrorToast();
  const auth = useAppSelector(s => s.auth);
  const [draft, setDraft] = useState<BorrowerDraft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [stateOptions, setStateOptions] = useState<string[]>([]);
  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [pickerType, setPickerType] = useState<'state' | 'city' | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [errors, setErrors] = useState<BorrowerErrors>({});

  const validateDraft = (next: BorrowerDraft): BorrowerErrors => {
    const phoneDigits = next.phone.replace(/\D/g, '');
    const pinDigits = next.pincode.replace(/\D/g, '');
    const out: BorrowerErrors = {};
    if (next.name.trim().length < 2) out.name = 'Enter full name';
    if (phoneDigits.length !== 10) out.phone = 'Enter 10-digit mobile number';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email.trim())) out.email = 'Enter valid email';
    if (!next.home.trim()) out.home = 'Enter house number';
    if (!next.street.trim()) out.street = 'Enter street/area';
    if (next.state.trim().length < 2) out.state = 'Select state';
    if (next.city.trim().length < 2) out.city = 'Select city';
    if (pinDigits.length !== 6) out.pincode = 'Enter 6-digit pincode';
    return out;
  };

  const canSave = useMemo(() => Object.keys(validateDraft(draft)).length === 0, [draft]);

  const update = <K extends keyof BorrowerDraft>(key: K, value: BorrowerDraft[K]) =>
    setDraft(prev => ({ ...prev, [key]: value }));

  const visiblePickerOptions = useMemo(() => {
    const source = pickerType === 'state' ? stateOptions : cityOptions;
    const query = pickerQuery.trim().toLowerCase();
    if (!query) return source;
    return source.filter(item => item.toLowerCase().includes(query));
  }, [pickerType, stateOptions, cityOptions, pickerQuery]);

  useEffect(() => {
    let mounted = true;
    const loadStates = async () => {
      setLoadingStates(true);
      try {
        const states = await fetchIndiaStates();
        if (mounted) setStateOptions(states);
      } catch (_e) {
        if (mounted) showErrorToast('Unable to load states right now');
      } finally {
        if (mounted) setLoadingStates(false);
      }
    };
    void loadStates();
    return () => {
      mounted = false;
    };
  }, [showErrorToast]);

  const loadCitiesForState = async (state: string) => {
    if (!state.trim()) {
      setCityOptions([]);
      return;
    }
    setLoadingCities(true);
    try {
      const cities = await fetchIndiaCitiesByState(state.trim());
      setCityOptions(cities);
    } catch (_e) {
      showErrorToast('Unable to load cities for selected state');
      setCityOptions([]);
    } finally {
      setLoadingCities(false);
    }
  };

  const handleStatePick = async (state: string) => {
    update('state', state);
    update('city', '');
    setErrors(prev => ({ ...prev, state: undefined, city: undefined }));
    setPickerType(null);
    setPickerQuery('');
    await loadCitiesForState(state);
  };

  const handlePincodeChange = async (value: string) => {
    const onlyDigits = value.replace(/\D/g, '').slice(0, 6);
    update('pincode', onlyDigits);
    if (onlyDigits.length !== 6) return;
    try {
      const data = await lookupIndianPincode(onlyDigits);
      if (!data) return;
      update('state', data.state);
      update('city', data.city);
      setErrors(prev => ({ ...prev, pincode: undefined, state: undefined, city: undefined }));
      if (!stateOptions.includes(data.state)) {
        setStateOptions(prev => [...prev, data.state].sort((a, b) => a.localeCompare(b)));
      }
      await loadCitiesForState(data.state);
    } catch (_e) {
      showErrorToast('Unable to auto-fill state and city from pincode');
    }
  };

  const saveBorrower = async () => {
    const nextErrors = validateDraft(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      showErrorToast('Please correct highlighted fields');
      return;
    }
    setSaving(true);
    try {
      if (!auth.accessToken || !auth.refreshToken) {
        showErrorToast('Please login again to continue');
        return;
      }
      const session = await createBorrowerWithRefresh(
        {
          accessToken: auth.accessToken,
          refreshToken: auth.refreshToken,
        },
        {
          name: draft.name.trim(),
          whatsapp_phone: `+91${draft.phone.replace(/\D/g, '')}`,
          email: draft.email.trim(),
          home: draft.home.trim(),
          street: draft.street.trim(),
          landmark: draft.landmark.trim(),
          city: draft.city.trim(),
          state: draft.state.trim(),
          pincode: draft.pincode.trim(),
        },
      );
      dispatch(setAuthTokens({ accessToken: session.accessToken, refreshToken: session.refreshToken }));
      showSuccessToast('Borrower saved. You can now create an agreement.');
      navigation.goBack();
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Failed to create borrower');
    } finally {
      setSaving(false);
    }
  };

  const noopRefresh = useCallback(async () => {}, []);
  const { refreshing, onRefresh } = usePullToRefresh(noopRefresh);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, styles.content]}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="person-add-outline" size={20} color={colors.primary} />
          </View>
          <Text style={styles.heroTitle}>Create new borrower</Text>
          <Text style={styles.heroSub}>
            Add borrower details first. Agreement setup can be done right after this.
          </Text>
        </View>

        <View style={styles.ownerCard}>
          <Text style={styles.ownerLabel}>Created by</Text>
          <Text style={styles.ownerValue}>{auth.fullName || 'Lender account'}</Text>
          <Text style={styles.ownerMeta}>{auth.phone ? `+${auth.phone}` : 'Phone not available'}</Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Borrower details</Text>
          <TextInput
            value={draft.name}
            onChangeText={v => {
              update('name', v);
              setErrors(prev => ({ ...prev, name: undefined }));
            }}
            placeholder="Full name"
            placeholderTextColor={colors.mutedText}
            style={[sharedStyles.input, errors.name && styles.inputError]}
          />
          {errors.name ? <Text style={styles.errorText}>{errors.name}</Text> : null}
          <View style={[styles.phoneWrap, errors.phone && styles.inputError]}>
            <View style={styles.phonePrefix}>
              <Text style={styles.phonePrefixText}>+91</Text>
            </View>
            <TextInput
              value={draft.phone}
              onChangeText={v => {
                update('phone', v.replace(/\D/g, '').slice(0, 10));
                setErrors(prev => ({ ...prev, phone: undefined }));
              }}
              placeholder="Mobile number"
              placeholderTextColor={colors.mutedText}
              keyboardType="number-pad"
              style={styles.phoneInput}
              maxLength={10}
            />
          </View>
          {errors.phone ? <Text style={styles.errorText}>{errors.phone}</Text> : null}
          <TextInput
            value={draft.email}
            onChangeText={v => {
              update('email', v.trim());
              setErrors(prev => ({ ...prev, email: undefined }));
            }}
            placeholder="Email address"
            placeholderTextColor={colors.mutedText}
            keyboardType="email-address"
            autoCapitalize="none"
            style={[sharedStyles.input, errors.email && styles.inputError]}
          />
          {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Address details</Text>
          <View style={styles.rowTwo}>
            <TextInput
              value={draft.pincode}
              onChangeText={v => {
                setErrors(prev => ({ ...prev, pincode: undefined }));
                void handlePincodeChange(v);
              }}
              placeholder="Pincode"
              placeholderTextColor={colors.mutedText}
              keyboardType="number-pad"
              style={[sharedStyles.input, styles.halfInput, errors.pincode && styles.inputError]}
              maxLength={6}
            />
            <TextInput
              value={draft.home}
              onChangeText={v => {
                update('home', v.replace(/[^0-9A-Za-z/-]/g, ''));
                setErrors(prev => ({ ...prev, home: undefined }));
              }}
              placeholder="Home / Flat no."
              placeholderTextColor={colors.mutedText}
              keyboardType="number-pad"
              style={[sharedStyles.input, styles.halfInput, errors.home && styles.inputError]}
            />
          </View>
          {errors.pincode ? <Text style={styles.errorText}>{errors.pincode}</Text> : null}
          {errors.home ? <Text style={styles.errorText}>{errors.home}</Text> : null}
          <TextInput
            value={draft.street}
            onChangeText={v => {
              update('street', v);
              setErrors(prev => ({ ...prev, street: undefined }));
            }}
            placeholder="Street / Area"
            placeholderTextColor={colors.mutedText}
            style={[sharedStyles.input, errors.street && styles.inputError]}
          />
          {errors.street ? <Text style={styles.errorText}>{errors.street}</Text> : null}
          <TextInput
            value={draft.landmark}
            onChangeText={v => update('landmark', v)}
            placeholder="Landmark (optional)"
            placeholderTextColor={colors.mutedText}
            style={sharedStyles.input}
          />
          <View style={styles.rowTwo}>
            <Pressable
              onPress={() => setPickerType('city')}
              disabled={!draft.state || loadingCities}
              style={[
                styles.dropdownField,
                styles.halfInput,
                !draft.state && styles.dropdownDisabled,
                errors.city && styles.inputError,
              ]}
            >
              <Text style={[styles.dropdownText, !draft.city && styles.dropdownPlaceholder]}>
                {draft.city || (loadingCities ? 'Loading cities...' : 'Select city')}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.mutedText} />
            </Pressable>
            <Pressable
              onPress={() => setPickerType('state')}
              style={[styles.dropdownField, styles.halfInput, errors.state && styles.inputError]}
            >
              <Text style={[styles.dropdownText, !draft.state && styles.dropdownPlaceholder]}>
                {draft.state || (loadingStates ? 'Loading states...' : 'Select state')}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.mutedText} />
            </Pressable>
          </View>
          {errors.state ? <Text style={styles.errorText}>{errors.state}</Text> : null}
          {errors.city ? <Text style={styles.errorText}>{errors.city}</Text> : null}
        </View>

        <Pressable
          onPress={saveBorrower}
          disabled={!canSave || saving}
          style={[sharedStyles.primaryButton, (!canSave || saving) && styles.primaryDisabled]}
        >
          {saving ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={sharedStyles.primaryButtonText}>Save borrower</Text>
          )}
        </Pressable>
      </RefreshableScrollView>

      <Modal visible={pickerType != null} animationType="slide" transparent onRequestClose={() => setPickerType(null)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setPickerType(null)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{pickerType === 'state' ? 'Select state' : 'Select city'}</Text>
            <TextInput
              value={pickerQuery}
              onChangeText={setPickerQuery}
              placeholder="Search"
              placeholderTextColor={colors.mutedText}
              style={sharedStyles.input}
            />
            <ScrollView style={{ maxHeight: 320 }}>
              {visiblePickerOptions.map(item => (
                <Pressable
                  key={item}
                  style={styles.optionRow}
                  onPress={() => {
                    if (pickerType === 'state') {
                      void handleStatePick(item);
                    } else {
                      update('city', item);
                      setPickerType(null);
                      setPickerQuery('');
                    }
                  }}
                >
                  <Text style={styles.optionText}>{item}</Text>
                </Pressable>
              ))}
              {visiblePickerOptions.length === 0 ? (
                <Text style={styles.emptyHint}>No options found</Text>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
