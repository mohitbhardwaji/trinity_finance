import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonActions, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { launchImageLibrary } from 'react-native-image-picker';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { setAuthTokens } from '../../../store/agreementsSlice';
import { payLoanWithRefresh, uploadCollateralImageWithRefresh } from '../../../auth/api';
import { InAppProofViewer } from '../../../components/InAppProofViewer';
import { useErrorToast } from '../../../components/ErrorToastProvider';
import type { BorrowerPayStackParamList } from '../../navigation/types';
import { useSharedStyles, useTheme } from '../../../theme';
import { formatInr } from '../../../utils/currency';
import { formatDueLabel } from '../../../lender/utils/lenderHomeLists';
import { makeBorrowerPayStyles, parseAmountInput, type ProofSlot } from './BorrowerPayScreen';

function isDueOverdue(dueDateIso: string): boolean {
  const t = dueDateIso.trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(t)) return false;
  const day = t.slice(0, 10);
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return day < `${y}-${m}-${d}`;
}

export function BorrowerPayInstallmentScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<BorrowerPayStackParamList>>();
  const route = useRoute<RouteProp<BorrowerPayStackParamList, 'PayInstallment'>>();
  const { lenderId, lenderName, payment } = route.params;

  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeBorrowerPayStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const { auth } = useAppSelector(s => s);
  const { showErrorToast, showSuccessToast } = useErrorToast();

  const [amountInput, setAmountInput] = useState(String(payment.amount));
  const [remark, setRemark] = useState('');
  const [proofSlots, setProofSlots] = useState<ProofSlot[]>([]);
  const proofIdRef = useRef(0);
  const [submitting, setSubmitting] = useState(false);
  const [receiptViewer, setReceiptViewer] = useState<{ urls: string[] } | null>(null);

  const anyProofUploading = proofSlots.some(s => s.uploading);
  const overdue = isDueOverdue(payment.due_date);
  const loanTitle = payment.loans?.title?.trim() || 'Loan';

  const pickProofImage = () => {
    if (!auth.accessToken || !auth.refreshToken) {
      showErrorToast('Please sign in again to upload');
      return;
    }
    launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 }, response => {
      if (response.didCancel || response.errorMessage) {
        if (response.errorMessage) showErrorToast(response.errorMessage);
        return;
      }
      const asset = response.assets?.[0];
      if (!asset?.uri) return;
      proofIdRef.current += 1;
      const id = `proof-${proofIdRef.current}`;
      setProofSlots(prev => [...prev, { id, localUri: asset.uri!, publicUrl: null, uploading: true }]);
      void (async () => {
        try {
          const result = await uploadCollateralImageWithRefresh(
            { accessToken: auth.accessToken!, refreshToken: auth.refreshToken! },
            asset.uri!,
            asset.type || 'image/jpeg',
            asset.fileName ?? null,
            'payment-proofs',
          );
          dispatch(
            setAuthTokens({
              accessToken: result.session.accessToken,
              refreshToken: result.session.refreshToken,
            }),
          );
          setProofSlots(prev =>
            prev.map(s => (s.id === id ? { ...s, publicUrl: result.publicUrl, uploading: false } : s)),
          );
          showSuccessToast('Receipt uploaded');
        } catch (e) {
          setProofSlots(prev => prev.filter(s => s.id !== id));
          showErrorToast(e instanceof Error ? e.message : 'Upload failed');
        }
      })();
    });
  };

  const removeProofSlot = (slotId: string) => {
    setProofSlots(prev => prev.filter(s => s.id !== slotId));
  };

  const onSubmit = async () => {
    if (!auth.accessToken || !auth.refreshToken) {
      showErrorToast('Please sign in again');
      return;
    }
    const amount = parseAmountInput(amountInput);
    if (amount == null) {
      showErrorToast('Enter a valid amount');
      return;
    }
    setSubmitting(true);
    try {
      const proofUrls = proofSlots.map(s => s.publicUrl?.trim()).filter((u): u is string => !!u);
      const nextSession = await payLoanWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        {
          payment_id: payment.id,
          amount,
          proof_url: proofUrls,
          remark: remark.trim(),
        },
      );
      dispatch(
        setAuthTokens({
          accessToken: nextSession.accessToken,
          refreshToken: nextSession.refreshToken,
        }),
      );
      const amountLabel = formatInr(amount);
      navigation.dispatch(
        CommonActions.reset({
          index: 1,
          routes: [
            { name: 'PayHome' },
            { name: 'PaySuccess', params: { amountLabel } },
          ],
        }),
      );
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not submit payment');
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit =
    !submitting &&
    !anyProofUploading &&
    parseAmountInput(amountInput) != null &&
    !!auth.accessToken &&
    !!auth.refreshToken;

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, { paddingTop: 8 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <Text style={sharedStyles.pageTitle}>{loanTitle}</Text>
          <Text style={sharedStyles.pageSubTitle}>
            Lender {lenderName} · {formatInr(payment.amount)} due {formatDueLabel(payment.due_date)}
            {overdue ? ' · Overdue' : ''}
          </Text>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.formCardTitle}>Payment details</Text>
          <Text style={styles.formCardHint}>
            Enter the amount you paid, add a short note, and attach receipt photos if you have them. We upload each
            image securely and send the links to your lender.
          </Text>

          <View style={sharedStyles.inputWrap}>
            <Text style={sharedStyles.inputLabel}>Amount paid (₹)</Text>
            <TextInput
              style={sharedStyles.input}
              placeholder="0"
              placeholderTextColor={colors.mutedText}
              value={amountInput}
              onChangeText={setAmountInput}
              keyboardType="decimal-pad"
            />
          </View>

          <View style={sharedStyles.inputWrap}>
            <Text style={sharedStyles.inputLabel}>Note to lender</Text>
            <TextInput
              style={[sharedStyles.input, styles.noteInput]}
              placeholder="e.g. UPI ref, cash handed on date…"
              placeholderTextColor={colors.mutedText}
              value={remark}
              onChangeText={setRemark}
              multiline
              textAlignVertical="top"
            />
          </View>

          <Text style={sharedStyles.inputLabel}>Payment receipts</Text>
          {proofSlots.length > 0 ? (
            <View style={styles.proofList}>
              {proofSlots.map((slot, idx) => (
                <View key={slot.id} style={styles.proofItemCard}>
                  <View style={styles.previewImageWrap}>
                    <Pressable
                      onPress={() => {
                        const u = slot.publicUrl ?? slot.localUri;
                        if (u && !slot.uploading) setReceiptViewer({ urls: [u] });
                      }}
                      disabled={slot.uploading || !(slot.publicUrl ?? slot.localUri)}
                      style={styles.previewImageHit}
                      accessibilityRole="button"
                      accessibilityLabel={`View receipt ${idx + 1} full screen`}
                    >
                      <Image
                        source={{ uri: slot.publicUrl ?? slot.localUri }}
                        style={styles.previewImage}
                        resizeMode="cover"
                      />
                    </Pressable>
                    {slot.uploading ? (
                      <View style={styles.previewUploading}>
                        <ActivityIndicator color={colors.white} size="large" />
                        <Text style={styles.previewUploadingText}>Uploading…</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.proofItemFooter}>
                    <Text style={styles.proofItemLabel}>Receipt {idx + 1}</Text>
                    <Pressable
                      style={[styles.previewBtnDanger, styles.proofRemoveBtn]}
                      onPress={() => removeProofSlot(slot.id)}
                      disabled={slot.uploading}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove receipt ${idx + 1}`}
                    >
                      <Text style={styles.previewBtnDangerText}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <Pressable
            style={[proofSlots.length > 0 ? styles.addAnotherRow : styles.attachRow]}
            onPress={pickProofImage}
            accessibilityRole="button"
            accessibilityLabel={proofSlots.length > 0 ? 'Add another receipt' : 'Add receipt or screenshot'}
          >
            <View style={styles.attachIcon}>
              <Ionicons name="images-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.attachTextCol}>
              <Text style={styles.attachTitle}>
                {proofSlots.length > 0 ? 'Add another receipt' : 'Add receipt or screenshot'}
              </Text>
              <Text style={styles.attachSub}>
                {proofSlots.length > 0
                  ? 'Optional · You can attach as many images as you need'
                  : 'Optional · JPG or PNG from your gallery'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedText} />
          </Pressable>

          <Pressable
            style={[sharedStyles.primaryButton, styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
            onPress={() => void onSubmit()}
            disabled={!canSubmit}
          >
            {submitting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={[sharedStyles.primaryButtonText, !canSubmit && styles.submitTextDisabled]}>
                Submit payment
              </Text>
            )}
          </Pressable>
          <Text style={styles.footnote}>
            Your lender will confirm the payment in the app. This step does not move money.
          </Text>
        </View>
      </ScrollView>

      <InAppProofViewer
        visible={receiptViewer != null}
        urls={receiptViewer?.urls ?? []}
        initialIndex={0}
        title="Receipt preview"
        onClose={() => setReceiptViewer(null)}
      />
    </SafeAreaView>
  );
}
