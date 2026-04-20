import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../theme/colors';
import { useTheme } from '../theme';

export function normalizeDocumentUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return t;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

function isLikelyRasterImageUrl(url: string): boolean {
  const path = url.split('?')[0].toLowerCase();
  return /\.(png|jpe?g|gif|webp|bmp|heic)(\?|$)/i.test(path) || url.startsWith('file://');
}

function webViewDisplayUri(url: string): string {
  const u = normalizeDocumentUrl(url);
  const path = u.split('?')[0].toLowerCase();
  const isPdf = path.endsWith('.pdf');
  const isOffice = /\.(doc|docx|ppt|pptx|xls|xlsx)(\?|$)/i.test(path);
  if (Platform.OS === 'android' && (isPdf || isOffice)) {
    return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(u)}`;
  }
  return u;
}

export type InAppProofViewerProps = {
  visible: boolean;
  urls: string[];
  initialIndex?: number;
  title?: string;
  onClose: () => void;
};

export function InAppProofViewer({
  visible,
  urls,
  initialIndex = 0,
  title = 'Document',
  onClose,
}: InAppProofViewerProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeInAppProofViewerStyles(colors), [colors]);
  const list = useMemo(() => urls.map(u => u.trim()).filter(Boolean), [urls]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [webKey, setWebKey] = useState(0);

  useEffect(() => {
    if (!visible || list.length === 0) return;
    const next = Math.min(Math.max(0, initialIndex), list.length - 1);
    setIndex(next);
    setLoading(true);
    setWebKey(k => k + 1);
  }, [visible, initialIndex, list]);

  const current = list[index] ?? '';
  const useImage = isLikelyRasterImageUrl(current);
  const canPrev = index > 0;
  const canNext = index < list.length - 1;

  const goPrev = useCallback(() => {
    if (!canPrev) return;
    setIndex(i => i - 1);
    setLoading(true);
    setWebKey(k => k + 1);
  }, [canPrev]);

  const goNext = useCallback(() => {
    if (!canNext) return;
    setIndex(i => i + 1);
    setLoading(true);
    setWebKey(k => k + 1);
  }, [canNext]);

  const openExternally = useCallback(() => {
    if (!current) return;
    void Linking.openURL(normalizeDocumentUrl(current)).catch(() => {});
  }, [current]);

  if (!visible || list.length === 0) {
    return null;
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            onPress={openExternally}
            style={styles.headerIconHit}
            accessibilityRole="button"
            accessibilityLabel="Open in browser"
          >
            <Ionicons name="open-outline" size={22} color={colors.primary} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {list.length > 1 ? (
              <Text style={styles.sub}>
                {index + 1} of {list.length}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={onClose}
            style={styles.headerIconHit}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>

        {list.length > 1 ? (
          <View style={styles.pager}>
            <Pressable
              onPress={goPrev}
              disabled={!canPrev}
              style={[styles.pagerBtn, !canPrev && styles.pagerBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Previous document"
            >
              <Ionicons name="chevron-back" size={22} color={canPrev ? colors.primary : colors.border} />
            </Pressable>
            <Text style={styles.pagerHint}>Swipe through attachments with the arrows</Text>
            <Pressable
              onPress={goNext}
              disabled={!canNext}
              style={[styles.pagerBtn, !canNext && styles.pagerBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Next document"
            >
              <Ionicons name="chevron-forward" size={22} color={canNext ? colors.primary : colors.border} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.body}>
          {useImage ? (
            <View style={styles.imageWrap}>
              <Image
                source={{ uri: normalizeDocumentUrl(current) }}
                style={styles.image}
                resizeMode="contain"
                onLoadEnd={() => setLoading(false)}
                onError={() => setLoading(false)}
              />
            </View>
          ) : (
            <WebView
              key={`${webKey}-${index}-${current.slice(-24)}`}
              source={{ uri: webViewDisplayUri(current) }}
              style={styles.webview}
              onLoadStart={() => setLoading(true)}
              onLoadEnd={() => setLoading(false)}
              onError={() => setLoading(false)}
              originWhitelist={['*']}
              allowsInlineMediaPlayback
              setSupportMultipleWindows={false}
            />
          )}
          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading…</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.bottomBar}>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.bottomCloseBtn, pressed && styles.bottomCloseBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Close viewer"
          >
            <Text style={styles.bottomCloseLabel}>Close</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function makeInAppProofViewerStyles(colors: AppColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.white,
  },
  headerIconHit: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  headerCenter: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  title: { fontSize: 16, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12, fontWeight: '600', color: colors.mutedText, marginTop: 2 },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pagerBtn: { padding: 8 },
  pagerBtnDisabled: { opacity: 0.35 },
  pagerHint: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedText,
    paddingHorizontal: 8,
  },
  body: { flex: 1, backgroundColor: '#0f172a', minHeight: 0 },
  webview: { flex: 1, backgroundColor: 'transparent' },
  imageWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15,23,42,0.25)',
  },
  loadingText: { marginTop: 10, fontSize: 14, fontWeight: '600', color: colors.white },
  bottomBar: {
    flexShrink: 0,
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  bottomCloseBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bottomCloseBtnPressed: { opacity: 0.92 },
  bottomCloseLabel: { fontSize: 16, fontWeight: '800', color: colors.text },
  });
}
