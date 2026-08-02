import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Linking, StatusBar, StyleSheet, Text, View } from 'react-native';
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
import { AppGateScreen } from './src/components/appUpdate/AppGateScreen';
import { AppOptionalUpdateModal } from './src/components/appUpdate/AppOptionalUpdateModal';
import { initOneSignal } from './src/push/initOneSignal';
import { fetchAppVersionConfig } from './src/config/appVersionConfig';
import {
  checkRevopushForUpdate,
  downloadAndInstallRevopushUpdate,
  type RevopushUpdateOffer,
} from './src/push/revopushUpdate';

type GateState =
  | { type: 'none' }
  | { type: 'maintenance'; title: string; message: string }
  | {
      type: 'force_update';
      source: 'store' | 'ota';
      title: string;
      message: string;
      updateUrl?: string;
      otaOffer?: RevopushUpdateOffer;
    }
  | {
      type: 'optional_update';
      source: 'store' | 'ota';
      title: string;
      message: string;
      updateUrl?: string;
      dismissKey: string;
      otaOffer?: RevopushUpdateOffer;
    };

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
  const [dismissedOptionalKeys, setDismissedOptionalKeys] = useState<string[]>([]);
  const [minLoadingDone, setMinLoadingDone] = useState(false);
  const [otaInstalling, setOtaInstalling] = useState(false);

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

        let next: GateState = { type: 'none' };

        if (isMaintenanceEnabled) {
          next = {
            type: 'maintenance',
            title: config.maintenance.title || 'We are under maintenance',
            message: config.maintenance.message || 'Please check back in a little while.',
          };
        } else {
          const belowMinSupported = isVersionLower(currentVersion, config.minSupportedVersion);
          if (config.forceUpdate || belowMinSupported) {
            next = {
              type: 'force_update',
              source: 'store',
              title: 'Update required',
              message: `A new version is required to continue. You are on ${currentVersion}.`,
              updateUrl: config.updateUrl,
            };
          } else {
            const hasOptionalStoreUpdate = isVersionLower(currentVersion, config.latestVersion);
            const storeDismissKey = `store:${config.latestVersion}`;
            if (hasOptionalStoreUpdate && !dismissedOptionalKeys.includes(storeDismissKey)) {
              next = {
                type: 'optional_update',
                source: 'store',
                title: 'Update available',
                message: `Version ${config.latestVersion} is available with improvements.`,
                updateUrl: config.updateUrl,
                dismissKey: storeDismissKey,
              };
            }
          }
        }

        if (next.type === 'none') {
          const ota = await checkRevopushForUpdate();
          if (ota) {
            const otaDismissKey = `ota:${ota.label}`;
            if (ota.isMandatory) {
              next = {
                type: 'force_update',
                source: 'ota',
                title: 'Update required',
                message: ota.description,
                otaOffer: ota,
              };
            } else if (!dismissedOptionalKeys.includes(otaDismissKey)) {
              next = {
                type: 'optional_update',
                source: 'ota',
                title: 'Update available',
                message: ota.description,
                dismissKey: otaDismissKey,
                otaOffer: ota,
              };
            }
          }
        }

        if (!mounted) return;
        setGateState(next);
      } catch (e) {
        console.warn('[AppConfig] failed, allowing app flow', e);
      } finally {
        if (mounted) setVersionCheckDone(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [ready, dismissedOptionalKeys]);

  const openStoreUpdateUrl = (url: string) => {
    if (!url) return;
    void Linking.openURL(url).catch(err => {
      console.warn('[AppConfig] update URL failed', err);
    });
  };

  const runOtaInstall = useCallback(async (offer: RevopushUpdateOffer) => {
    setOtaInstalling(true);
    try {
      await downloadAndInstallRevopushUpdate(offer);
    } catch (e) {
      console.warn('[Revopush] install failed', e);
      setOtaInstalling(false);
    }
  }, []);

  const dismissOptional = useCallback((dismissKey: string) => {
    setDismissedOptionalKeys(prev => (prev.includes(dismissKey) ? prev : [...prev, dismissKey]));
    setGateState({ type: 'none' });
  }, []);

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
              <AppGateScreen
                title={gateState.title}
                message={gateState.message}
                buttonLabel="Close"
                animationSource={require('./src/assets/lottie/underMaintainance.json')}
                onPress={() => BackHandler.exitApp()}
              />
            ) : null}

            {gateState.type === 'force_update' ? (
              <AppGateScreen
                title={gateState.title}
                message={gateState.message}
                buttonLabel={gateState.source === 'ota' && otaInstalling ? 'Installing…' : 'Update'}
                busy={gateState.source === 'ota' && otaInstalling}
                onPress={() => {
                  if (gateState.source === 'store') {
                    openStoreUpdateUrl(gateState.updateUrl ?? '');
                    return;
                  }
                  if (gateState.otaOffer) {
                    void runOtaInstall(gateState.otaOffer);
                  }
                }}
              />
            ) : null}

            {gateState.type === 'optional_update' ? (
              <AppOptionalUpdateModal
                visible
                title={gateState.title}
                message={gateState.message}
                busy={gateState.source === 'ota' && otaInstalling}
                updateLabel={gateState.source === 'ota' && otaInstalling ? 'Installing…' : 'Update'}
                onLater={() => dismissOptional(gateState.dismissKey)}
                onUpdate={() => {
                  if (gateState.source === 'store') {
                    openStoreUpdateUrl(gateState.updateUrl ?? '');
                    return;
                  }
                  if (gateState.otaOffer) {
                    void runOtaInstall(gateState.otaOffer);
                  }
                }}
              />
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
});

export default App;
