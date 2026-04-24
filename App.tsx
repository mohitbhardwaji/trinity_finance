import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Linking, Modal, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { DarkTheme as NavDarkTheme, DefaultTheme as NavDefaultTheme, NavigationContainer, type Theme as NavigationTheme } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import LottieView from 'lottie-react-native';
import { ThemeProvider, useTheme } from './src/theme';
import { loadPersistedState, store } from './src/store';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ErrorToastProvider } from './src/components/ErrorToastProvider';
import { initOneSignal } from './src/push/initOneSignal';
import { fetchAppVersionConfig } from './src/config/appVersionConfig';

type GateState =
  | { type: 'none' }
  | { type: 'maintenance'; title: string; message: string }
  | { type: 'force_update'; title: string; message: string; updateUrl: string }
  | { type: 'optional_update'; title: string; message: string; updateUrl: string; latestVersion: string };

const CURRENT_APP_VERSION = String((require('./package.json') as { version?: string }).version ?? '0.0.0');

function normalizeVersion(version: string): number[] {
  return version
    .split('.')
    .map(part => Number.parseInt(part, 10))
    .map(n => (Number.isFinite(n) ? n : 0));
}

function isVersionLower(current: string, target: string): boolean {
  const a = normalizeVersion(current);
  const b = normalizeVersion(target);
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av < bv) return true;
    if (av > bv) return false;
  }
  return false;
}

function GateScreen({
  title,
  message,
  buttonLabel,
  animationSource,
  onPress,
}: {
  title: string;
  message: string;
  buttonLabel: string;
  animationSource: React.ComponentProps<typeof LottieView>['source'];
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const animationRef = useRef<LottieView>(null);

  useEffect(() => {
    animationRef.current?.reset();
    animationRef.current?.play();
  }, [animationSource]);

  return (
    <View style={[styles.gateContainer, { backgroundColor: colors.bg }]}>
      <LottieView
        ref={animationRef}
        key={String(animationSource)}
        source={animationSource}
        autoPlay
        loop
        style={styles.gateAnimation}
      />
      <Text style={[styles.gateTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.gateMessage, { color: colors.mutedText }]}>{message}</Text>
      <Pressable style={styles.gateButton} onPress={onPress}>
        <Text style={styles.gateButtonText}>{buttonLabel}</Text>
      </Pressable>
    </View>
  );
}

function AppLoadingView() {
  const [dotCount, setDotCount] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setDotCount(prev => (prev >= 3 ? 0 : prev + 1));
    }, 450);
    return () => clearInterval(id);
  }, []);

  const dots = '.'.repeat(dotCount);
  return (
    <View style={[styles.centered, styles.bootLoadingContainer]}>
      <LottieView source={require('./src/assets/lottie/boot.json')} autoPlay loop style={styles.bootAnimation} />
      <Text style={[styles.loadingText, styles.bootLoadingText]}>Loading Raghav Capital{dots}</Text>
    </View>
  );
}

function ThemedRoot() {
  const { colors, isDark } = useTheme();

  const navigationTheme = useMemo((): NavigationTheme => {
    const base = isDark ? NavDarkTheme : NavDefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.bg,
        card: colors.white,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [colors, isDark]);

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} />
      <ErrorToastProvider>
        <NavigationContainer theme={navigationTheme}>
          <View style={styles.navRoot}>
            <RootNavigator />
          </View>
        </NavigationContainer>
      </ErrorToastProvider>
    </>
  );
}

function App() {
  const [ready, setReady] = useState(false);
  const [gateState, setGateState] = useState<GateState>({ type: 'none' });
  const [versionCheckDone, setVersionCheckDone] = useState(false);
  const [dismissedOptionalVersion, setDismissedOptionalVersion] = useState<string | null>(null);
  const [minLoadingDone, setMinLoadingDone] = useState(false);
  const isBlockingGate =
    gateState.type === 'maintenance' || gateState.type === 'force_update';
  const shouldShowLoading = !minLoadingDone && !ready || !versionCheckDone;

  useEffect(() => {
    loadPersistedState().finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setMinLoadingDone(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    try {
      void Feather.loadFont();
    } catch {
      // Native module may be unavailable in some environments.
    }
  }, []);

  useEffect(() => {
    initOneSignal();
  }, []);

  useEffect(() => {
    if (!ready) return;
    let mounted = true;
    void (async () => {
      try {
        const config = await fetchAppVersionConfig();
        console.log('[AppConfig] gate input', JSON.stringify(config, null, 2));
        const currentVersion = CURRENT_APP_VERSION;
        const isMaintenanceEnabled =
          config.maintenance.isEnabled && !config.maintenance.allowBypassVersions.includes(currentVersion);
        if (isMaintenanceEnabled) {
          if (!mounted) return;
          setGateState({
            type: 'maintenance',
            title: config.maintenance.title || 'We are under maintenance',
            message: config.maintenance.message || 'Please check back in a little while.',
          });
          return;
        }
        const belowMinSupported = isVersionLower(currentVersion, config.minSupportedVersion);
        if (config.forceUpdate || belowMinSupported) {
          if (!mounted) return;
          setGateState({
            type: 'force_update',
            title: 'Update required',
            message: `A new version is required to continue. You are on ${currentVersion}.`,
            updateUrl: config.updateUrl,
          });
          return;
        }
        const hasOptionalUpdate = isVersionLower(currentVersion, config.latestVersion);
        if (hasOptionalUpdate && dismissedOptionalVersion !== config.latestVersion) {
          if (!mounted) return;
          setGateState({
            type: 'optional_update',
            title: 'Update available',
            message: `Version ${config.latestVersion} is available with improvements.`,
            updateUrl: config.updateUrl,
            latestVersion: config.latestVersion,
          });
          return;
        }
        if (mounted) setGateState({ type: 'none' });
      } catch (e) {
        console.warn('[AppConfig] failed, allowing app flow', e);
      } finally {
        if (mounted) setVersionCheckDone(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [ready, dismissedOptionalVersion]);

  const openUpdateUrl = (url: string) => {
    if (!url) return;
    void Linking.openURL(url).catch(err => {
      console.warn('[AppConfig] update URL failed', err);
    });
  };

  return (
    <GestureHandlerRootView style={styles.navRoot}>
      <SafeAreaProvider style={styles.navRoot}>
        <Provider store={store}>
          <ThemeProvider>
            {shouldShowLoading ? (
              <AppLoadingView />
            ) : isBlockingGate ? null : (
              <ThemedRoot />
            )}
            {gateState.type === 'maintenance' ? (
              <GateScreen
                title={gateState.title}
                message={gateState.message}
                buttonLabel="Close"
                animationSource={require('./src/assets/lottie/underMaintainance.json')}
                onPress={() => BackHandler.exitApp()}
              />
            ) : null}
            {gateState.type === 'force_update' ? (
              <GateScreen
                title={gateState.title}
                message={gateState.message}
                buttonLabel="Update"
                animationSource={require('./src/assets/lottie/updateApp.json')}
                onPress={() => openUpdateUrl(gateState.updateUrl)}
              />
            ) : null}
            {gateState.type === 'optional_update' ? (
              <Modal visible transparent animationType="fade">
                <View style={styles.modalBackdrop}>
                  <View style={styles.modalCard}>
                    <LottieView
                      source={require('./src/assets/lottie/updateApp.json')}
                      autoPlay
                      loop
                      style={styles.modalAnimation}
                    />
                    <Text style={styles.modalTitle}>{gateState.title}</Text>
                    <Text style={styles.modalMessage}>{gateState.message}</Text>
                    <View style={styles.modalActions}>
                      <Pressable
                        style={[styles.modalActionButton, styles.modalLaterButton]}
                        onPress={() => {
                          setDismissedOptionalVersion(gateState.latestVersion);
                          setGateState({ type: 'none' });
                        }}
                      >
                        <Text style={styles.modalLaterText}>Later</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.modalActionButton, styles.modalUpdateButton]}
                        onPress={() => openUpdateUrl(gateState.updateUrl)}
                      >
                        <Text style={styles.modalUpdateText}>Update</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              </Modal>
            ) : null}
          </ThemeProvider>
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  navRoot: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 16, fontWeight: '600' },
  bootLoadingContainer: { backgroundColor: '#ffffff' },
  bootLoadingText: { color: '#170C79', marginTop: 10, fontSize: 18, fontWeight: '700' },
  bootAnimation: { width: 190, height: 190 },
  gateContainer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    zIndex: 20,
  },
  gateTitle: { fontSize: 32, fontWeight: '800', textAlign: 'center' },
  gateAnimation: { width: 250, height: 250, marginBottom: 8 },
  gateMessage: { fontSize: 16, textAlign: 'center', marginTop: 14, lineHeight: 23, maxWidth: 320 },
  gateButton: {
    marginTop: 24,
    borderRadius: 999,
    backgroundColor: '#111111',
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  gateButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    padding: 20,
  },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#111111' },
  modalAnimation: { width: 180, height: 180, alignSelf: 'center', marginBottom: 2 },
  modalMessage: { marginTop: 10, fontSize: 15, lineHeight: 21, color: '#555555' },
  modalActions: { marginTop: 18, flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalActionButton: {
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  modalLaterButton: { backgroundColor: '#eeeeee' },
  modalUpdateButton: { backgroundColor: '#111111' },
  modalLaterText: { color: '#111111', fontWeight: '700' },
  modalUpdateText: { color: '#ffffff', fontWeight: '700' },
});

export default App;
