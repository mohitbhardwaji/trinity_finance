import React, { useEffect, useMemo, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { DarkTheme as NavDarkTheme, DefaultTheme as NavDefaultTheme, NavigationContainer, type Theme as NavigationTheme } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import { ThemeProvider, useTheme } from './src/theme';
import { loadPersistedState, store } from './src/store';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ErrorToastProvider } from './src/components/ErrorToastProvider';
import { initOneSignal } from './src/push/initOneSignal';

function AppLoadingView() {
  const { colors } = useTheme();
  return (
    <View style={[styles.centered, { backgroundColor: colors.bg }]}>
      <Text style={[styles.loadingText, { color: colors.text }]}>Loading Raghav Capital...</Text>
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

  useEffect(() => {
    loadPersistedState().finally(() => setReady(true));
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
            {!ready ? <AppLoadingView /> : <ThemedRoot />}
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
});

export default App;
