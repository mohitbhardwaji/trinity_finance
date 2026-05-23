import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../theme/colors';
import { useTheme } from '../theme';
import {
  getLegalDocumentMeta,
  LEGAL_EFFECTIVE_DATE,
  type LegalKind,
} from '../legal/legalContent';

type Props = {
  visible: boolean;
  kind: LegalKind;
  onClose: () => void;
};

export function LegalDocumentModal({ visible, kind, onClose }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const meta = getLegalDocumentMeta(kind);
  const isTerms = kind === 'terms';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.header}>
            <View style={styles.headerIconWrap}>
              <Ionicons
                name={isTerms ? 'document-text-outline' : 'shield-checkmark-outline'}
                size={22}
                color={colors.primary}
              />
            </View>
            <View style={styles.headerText}>
              <Text style={styles.headerKicker}>{meta.kicker}</Text>
              <Text style={styles.headerTitle}>{meta.title}</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
              accessibilityLabel="Close"
              hitSlop={8}
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator
            bounces={false}
          >
            <View style={styles.effectivePill}>
              <Ionicons name="calendar-outline" size={14} color={colors.primaryMuted} />
              <Text style={styles.effectiveText}>Effective {LEGAL_EFFECTIVE_DATE}</Text>
            </View>
            <Text style={styles.lead}>{meta.subtitle}</Text>

            {meta.sections.map(section => (
              <View key={section.title} style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                {section.body.map((para, i) => (
                  <Text key={i} style={styles.sectionBody}>
                    {para}
                  </Text>
                ))}
              </View>
            ))}

            <View style={styles.footnote}>
              <Ionicons name="information-circle-outline" size={18} color={colors.mutedText} />
              <Text style={styles.footnoteText}>
                This text is a structured template for in-app display. Replace or extend it with
                counsel-approved copy before public release.
              </Text>
            </View>
          </ScrollView>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.doneBtn, pressed && styles.doneBtnPressed]}
          >
            <Text style={styles.doneBtnText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(15, 23, 42, 0.45)',
    },
    sheet: {
      maxHeight: '88%',
      backgroundColor: colors.white,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerText: {
      flex: 1,
      minWidth: 0,
    },
    headerKicker: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.primaryMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.3,
    },
    closeBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    closeBtnPressed: {
      opacity: 0.85,
    },
    scroll: {
      flexGrow: 0,
    },
    scrollContent: {
      paddingHorizontal: 18,
      paddingTop: 14,
      paddingBottom: 8,
      gap: 12,
    },
    effectivePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    effectiveText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.mutedText,
    },
    lead: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.mutedText,
      fontWeight: '500',
    },
    sectionCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 8,
    },
    sectionTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    sectionBody: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.text,
      fontWeight: '500',
      opacity: 0.92,
    },
    footnote: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    footnoteText: {
      flex: 1,
      fontSize: 12,
      lineHeight: 18,
      color: colors.mutedText,
      fontWeight: '500',
    },
    doneBtn: {
      marginHorizontal: 18,
      marginTop: 8,
      marginBottom: 4,
      minHeight: 48,
      borderRadius: 14,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    doneBtnPressed: {
      opacity: 0.9,
    },
    doneBtnText: {
      color: colors.white,
      fontSize: 15,
      fontWeight: '700',
    },
  });
}
