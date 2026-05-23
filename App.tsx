import React, { useEffect, useMemo, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavDefaultTheme,
  NavigationContainer,
  type Theme as NavigationTheme,
} from '@react-navigation/native';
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
import { AppGateProvider, useAppGate } from './src/state/appGate/AppGateContext';

const APP_DISPLAY_NAME = String(
  (require('./app.json') as { displayName?: string }).displayName ?? 'App',
);

function AppLoadingView() {
  const [dotCount, setDotCount] = useState(0);
  const { colors } = useTheme();

  useEffect(() => {
    const id = setInterval(() => {
      setDotCount(prev => (prev >= 3 ? 0 : prev + 1));
    }, 450);
    return () => clearInterval(id);
  }, []);

  const dots = '.'.repeat(dotCount);
  return (
    <View style={[styles.centered, { backgroundColor: colors.bg }]}>
      <LottieView source={require('./src/assets/lottie/boot.json')} autoPlay loop style={styles.bootAnimation} />
      <Text style={[styles.loadingText, { color: colors.primary, marginTop: 10 }]}>
        Loading {APP_DISPLAY_NAME}
        {dots}
      </Text>
    </View>
  );
}

function NavigationShell() {
  const { colors, isDark } = useTheme();
  const { onNavigationStateChange } = useAppGate();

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
    <NavigationContainer theme={navigationTheme} onStateChange={onNavigationStateChange}>
      <View style={styles.navRoot}>
        <RootNavigator />
      </View>
    </NavigationContainer>
  );
}

function ThemedRoot() {
  const { colors, isDark } = useTheme();

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} />
      <ErrorToastProvider>
        <AppGateProvider>
          <NavigationShell />
        </AppGateProvider>
      </ErrorToastProvider>
    </>
  );
}

function App() {
  const [ready, setReady] = useState(false);
  const [minLoadingDone, setMinLoadingDone] = useState(false);
  const shouldShowLoading = !minLoadingDone || !ready;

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

  return (
    <GestureHandlerRootView style={styles.navRoot}>
      <SafeAreaProvider style={styles.navRoot}>
        <Provider store={store}>
          <ThemeProvider>
            {shouldShowLoading ? (
              <AppLoadingView />
            ) : (
              <ThemedRoot />
            )}
          </ThemeProvider>
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  navRoot: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 18, fontWeight: '700' },
  bootAnimation: { width: 190, height: 190 },
});

export default App;
