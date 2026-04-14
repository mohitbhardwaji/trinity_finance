import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import { colors } from './src/theme';
import { loadPersistedState, store } from './src/store';
import { RootNavigator } from './src/navigation/RootNavigator';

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

  if (!ready) {
    return (
      <SafeAreaProvider>
        <View style={styles.centered}>
          <Text style={styles.loadingText}>Loading Raghav Capital...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
      </Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  loadingText: { color: colors.text, fontSize: 16, fontWeight: '600' },
});

export default App;
